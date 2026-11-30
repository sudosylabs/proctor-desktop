/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { ButtonControl } from '../../../../base/browser/ui/button/buttonControl.js';
import {
	Disposable,
	MutableDisposable,
	type IDisposable
} from '../../../../base/common/lifecycle.js';
import type {
	AdministrationFailure,
	AdministrationResponse,
	AdministrationValue
} from '../../../../platform/administration/common/administrationProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../../platform/theme/browser/proctorIcon.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import type { PageRead } from '../../../browser/authenticated/pages/pageRead.js';
import type { PageRowAction } from '../../../browser/authenticated/pages/pageSection.js';
import { IServerDataService } from '../../../services/serverData/common/serverData.js';
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import { IAdministrationFormatService } from '../administrationFormat.js';
import { InviteDialog } from '../invitations/inviteDialog.js';
import { AdminChanges, AdminConfirmation } from '../widgets/adminChanges.js';
import { PageFilters } from '../../../browser/authenticated/pages/pageFilters.js';
import { AdminFormDialog, type AdminFormValues } from '../widgets/adminFormDialog.js';
import type { PagePerson } from '../../../browser/authenticated/pages/pagePeoplePicker.js';
import { AdminList, initialsOf, type AdminCell, type AdminListItem } from '../widgets/adminList.js';
import { AdminPhotos } from '../widgets/adminPhotos.js';
import { PageMenuButton } from '../../../browser/authenticated/pages/rowMenuButton.js';
import { PageTabs } from '../../../browser/authenticated/pages/pageTabs.js';
import { createElementFactory } from '../../../../base/browser/documentElements.js';

type ClassTab = 'students' | 'teachers' | 'invitations';
import { adminRead, readOnce, readPages } from '../widgets/adminReads.js';

type Member = AdminListItem<'classMembers'>;
type Teacher = AdminListItem<'roleBindings'>;
type Klass = AdministrationValue<'class'>;

/**
 * One class and the people enrolled in it: enrolling an existing account, inviting students,
 * and ending an enrolment. Members are listed by id, so their names are read once each.
 */
export class ClassPage extends Disposable implements PageView {
	private readonly klass: PageRead<Klass, AdministrationFailure, AdministrationResponse>;
	private readonly members: AdminList<'classMembers'>;
	private readonly teachers: AdminList<'roleBindings'>;
	private readonly invitations: AdminList<'invitations'>;
	private readonly tabs: PageTabs<ClassTab>;
	private readonly hosts: Readonly<Record<ClassTab, HTMLElement>>;
	private readonly roleNames = new Map<string, string>();
	private readonly photos: AdminPhotos;
	private rolesLoad: Promise<void> | undefined;
	private roleChoices: readonly { readonly value: string; readonly label: string }[] = [];
	private visible = false;
	private readonly changes: AdminChanges;
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	private readonly names = new Map<string, string>();
	private readonly enrollButton: ButtonControl;
	private readonly addTeacherButton: ButtonControl;
	private readonly inviteButton: ButtonControl;
	private periodName = '';

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		private readonly classId: string,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService,
		@IPagePaneContext private readonly pane: IPagePaneContext
	) {
		super();
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		this.photos = this._register(instantiationService.createInstance(AdminPhotos));
		this._register(
			this.photos.onDidChange(() => {
				this.members.redraw();
				this.teachers.redraw();
			})
		);
		// The header acts on the tab shown, as the boards draw it: students on Students and
		// Invitations, teachers on Teachers.
		this.enrollButton = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: format.text('classEnroll'),
				icon: proctorIconFactory('action.invite')
			})
		);
		this._register(this.enrollButton.onDidRequest(() => this.enroll()));
		this.addTeacherButton = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: format.text('classAddTeacher'),
				icon: proctorIconFactory('action.invite')
			})
		);
		this.addTeacherButton.element.hidden = true;
		this._register(this.addTeacherButton.onDidRequest(() => void this.addTeacher()));
		this.inviteButton = this._register(
			new ButtonControl(headerActions, {
				variant: 'brand',
				label: format.text('classInvite'),
				icon: proctorIconFactory('admin.invitations')
			})
		);
		this._register(
			this.inviteButton.onDidRequest(() => {
				this.dialog.value = instantiationService.createInstance(
					InviteDialog,
					this.tabs.value === 'teachers' ? 'teachers' : 'students'
				);
			})
		);
		this._register(
			new PageMenuButton(headerActions, format.text('classMore'), () => this.menu(), pane)
		);

		// Students, Teachers and Invitations are tabs, each its own list with its count.
		const $ = createElementFactory(body.ownerDocument);
		this.tabs = this._register(
			new PageTabs<ClassTab>(
				body,
				format.text('classViews'),
				[
					{ id: 'students', label: format.text('classTabStudents') },
					{ id: 'teachers', label: format.text('classTabTeachers') },
					{ id: 'invitations', label: format.text('classTabInvitations') }
				],
				'students'
			)
		);
		const studentsHost = $('div.prctr-page-pane__panel');
		const teachersHost = $('div.prctr-page-pane__panel');
		const invitationsHost = $('div.prctr-page-pane__panel');
		body.append(studentsHost, teachersHost, invitationsHost);
		this.hosts = {
			students: studentsHost,
			teachers: teachersHost,
			invitations: invitationsHost
		};
		for (const [id, host] of Object.entries(this.hosts))
			this.tabs.setPanel(id as ClassTab, host);
		this._register(this.tabs.onDidChange(() => this.showTab()));
		const filters = this._register(new PageFilters(studentsHost));
		filters.addSelect<'current' | 'history'>(
			format.text('classEnrollment'),
			'status.success',
			[
				{ value: 'current', label: format.text('classCurrent') },
				{ value: 'history', label: format.text('classHistory') }
			],
			'current',
			(choice) =>
				this.members.setQuery({
					classId,
					...(choice === 'history' ? { history: true } : {})
				})
		);
		this.klass = this._register(adminRead(serverData, { kind: 'class', id: classId }));
		this._register(this.klass.onDidChange(() => this.renderHeading()));
		this.members = this._register(
			instantiationService.createInstance(
				AdminList<'classMembers'>,
				studentsHost,
				'classMembers',
				{ classId },
				{
					label: format.text('classStudents'),
					columns: [
						{
							label: format.text('classStudentColumn'),
							sort: { key: 'name', first: 'asc' },
							cell: (member) => this.person(member.userId)
						},
						{
							label: format.text('classEnrolledColumn'),
							width: '110px',
							sort: { key: 'enrolled', first: 'asc' },
							cell: (member) => ({
								kind: 'text',
								primary: format.date(member.startAt),
								mono: true
							})
						},
						{
							label: format.text('classStatusColumn'),
							width: '130px',
							cell: (member) =>
								member.disabledAt !== undefined
									? {
											kind: 'status',
											text: format.text('userDisabled'),
											tone: 'ink'
										}
									: member.endAt !== undefined && member.endAt <= format.now()
										? {
												kind: 'status',
												text: format.text('classEnded', {
													date: format.date(member.endAt)
												}),
												tone: 'neutral'
											}
										: {
												kind: 'status',
												text: format.text('classEnrolled'),
												tone: 'neutral'
											}
						}
					],
					rowId: (member) => member.id,
					rowName: (member) => this.names.get(member.userId) ?? '',
					sorting: {
						initial: { key: 'enrolled', dir: 'asc' },
						params: (sort) => ({ sort: sort.key as 'enrolled' | 'name', dir: sort.dir })
					},
					open: (member) => navigation.selectAdministrationPage('user', member.userId),
					actions: (member) => this.memberActions(member),
					empty: {
						title: format.text('classStudentsEmptyTitle'),
						text: format.text('classStudentsEmpty'),
						action: {
							label: format.text('classEnroll'),
							icon: 'object.student',
							run: () => this.enroll()
						},
						secondary: {
							label: format.text('classInvite'),
							icon: 'admin.invitations',
							run: () => {
								this.dialog.value = instantiationService.createInstance(
									InviteDialog,
									'students'
								);
							}
						}
					}
				}
			)
		);
		this._register(
			this.members.onDidLoad((members) => {
				this.count('students', this.members);
				void this.loadNames(members);
			})
		);
		this.teachers = this._register(
			instantiationService.createInstance(
				AdminList<'roleBindings'>,
				teachersHost,
				'roleBindings',
				{ scopeType: 'class', scopeId: classId },
				{
					label: format.text('classTeachers'),
					columns: [
						{
							label: format.text('classTeacherColumn'),
							width: '46%',
							cell: (binding) => this.person(binding.userId)
						},
						{
							label: format.text('classRoleColumn'),
							width: '30%',
							cell: (binding) => ({
								kind: 'text',
								primary: this.roleNames.get(binding.roleId) ?? '',
								quiet: true
							})
						},
						{
							label: format.text('classSinceColumn'),
							align: 'end',
							cell: (binding) => ({
								kind: 'text',
								primary: format.date(binding.startAt),
								mono: true,
								quiet: true
							})
						}
					],
					rowId: (binding) => binding.id,
					rowName: (binding) => this.names.get(binding.userId) ?? '',
					open: (binding) => navigation.selectAdministrationPage('user', binding.userId),
					actions: (binding) => this.teacherActions(binding),
					empty: {
						title: format.text('classTeachersEmptyTitle'),
						text: format.text('classTeachersEmpty'),
						action: {
							label: format.text('classAddTeacher'),
							icon: 'action.add',
							run: () => void this.addTeacher()
						}
					}
				}
			)
		);
		this._register(
			this.teachers.onDidLoad((bindings) => {
				this.count('teachers', this.teachers);
				void this.loadNames(bindings);
				void this.loadRoles();
			})
		);
		this.invitations = this._register(
			instantiationService.createInstance(
				AdminList<'invitations'>,
				invitationsHost,
				'invitations',
				{ targetId: classId, state: 'pending' },
				{
					label: format.text('classInvitations'),
					columns: [
						{
							label: format.text('classInviteeColumn'),
							width: '56%',
							cell: (invitation) => ({
								kind: 'text',
								primary: invitation.email,
								strong: true
							})
						},
						{
							label: format.text('classExpiresColumn'),
							align: 'end',
							cell: (invitation) => ({
								kind: 'text',
								primary: format.date(invitation.expiresAt),
								mono: true,
								quiet: true
							})
						}
					],
					rowId: (invitation) => invitation.id,
					rowName: (invitation) => invitation.email,
					empty: {
						title: format.text('classInvitationsEmptyTitle'),
						text: format.text('classInvitationsEmpty')
					}
				}
			)
		);
		this._register(
			this.invitations.onDidLoad(() => this.count('invitations', this.invitations))
		);
		this.showTab();
		this.renderHeading();
	}

	setVisible(visible: boolean): void {
		this.visible = visible;
		this.klass.setActive(visible);
		this.showTab();
	}

	private showTab(): void {
		const tab = this.tabs.value;
		for (const [id, host] of Object.entries(this.hosts)) host.hidden = id !== tab;
		this.members.setActive(this.visible && tab === 'students');
		this.teachers.setActive(this.visible && tab === 'teachers');
		this.invitations.setActive(this.visible && tab === 'invitations');
		const teachers = tab === 'teachers';
		this.enrollButton.element.hidden = teachers;
		this.addTeacherButton.element.hidden = !teachers;
		this.inviteButton.setState({
			label: this.format.text(teachers ? 'classInviteTeacher' : 'classInvite'),
			icon: proctorIconFactory('admin.invitations')
		});
	}

	private count(
		tab: ClassTab,
		list: {
			readonly totalCount: { readonly count: number; readonly atLeast: boolean } | undefined;
		}
	): void {
		const total = list.totalCount;
		this.tabs.setCount(
			tab,
			total === undefined
				? undefined
				: this.format.count(total.count) + (total.atLeast ? '+' : '')
		);
	}

	/** Role names for the Teachers tab and the add-teacher dialog, read once. */
	private loadRoles(): Promise<void> {
		this.rolesLoad ??= this.readRoles();
		return this.rolesLoad;
	}

	private async readRoles(): Promise<void> {
		const roles = await readPages(this.serverData, 'roles', {});
		if (this._store.isDisposed || roles.kind !== 'data') return;
		for (const role of roles.value.items) this.roleNames.set(role.id, role.displayName);
		// The usual choice first: the role that is most about running exams.
		const examShare = (permissions: readonly string[]) =>
			permissions.filter((action) => action.startsWith('exam')).length /
			Math.max(permissions.length, 1);
		this.roleChoices = roles.value.items
			.filter(
				(role) =>
					role.archivedAt === undefined && role.grantableScopeTypes.includes('class')
			)
			.sort((a, b) => examShare(b.permissions) - examShare(a.permissions))
			.map((role) => ({ value: role.id, label: role.displayName }));
		this.teachers.redraw();
	}

	private renderHeading(): void {
		const klass = this.klass.data;
		const trail = [
			{
				label: this.format.text('classTrail'),
				open: () => this.navigation.selectAdministrationPage('structure')
			}
		];
		if (klass === undefined) {
			this.pane.setHeading({ title: this.format.text('classTitle'), description: '', trail });
			return;
		}
		if (this.periodName === '') void this.loadPeriod(klass.academicPeriodId);
		this.pane.setHeading({
			title: klass.displayName,
			description: this.periodName,
			trail
		});
	}

	private async loadPeriod(periodId: string): Promise<void> {
		const periods = await readPages(this.serverData, 'academicPeriods', {}, 100);
		if (this._store.isDisposed || periods.kind === 'failure') return;
		this.periodName =
			periods.value.items.find((period) => period.id === periodId)?.displayName ?? '';
		if (this.periodName !== '') this.renderHeading();
	}

	private person(userId: string): AdminCell {
		const photo = this.photos.get(userId);
		return {
			kind: 'person',
			name: this.names.get(userId) ?? this.format.text('inviteLoading'),
			...(photo === undefined ? {} : { photo })
		};
	}

	private async loadNames(members: readonly { readonly userId: string }[]): Promise<void> {
		this.photos.load(members.map((member) => member.userId));
		const missing = [...new Set(members.map((member) => member.userId))].filter(
			(id) => !this.names.has(id)
		);
		if (missing.length === 0) return;
		const users = await Promise.all(
			missing.map((id) => readOnce(this.serverData, { kind: 'user', id }))
		);
		if (this._store.isDisposed) return;
		missing.forEach((id, index) => {
			const user = users[index]!;
			this.names.set(
				id,
				user.kind === 'data'
					? user.value.displayName
					: this.format.text('classUnknownPerson')
			);
		});
		this.members.redraw();
		this.teachers.redraw();
	}

	private memberActions(member: Member): readonly PageRowAction[] {
		const actions: PageRowAction[] = [
			{
				label: this.format.text('userOpen'),
				icon: 'action.openExternal',
				run: () => this.navigation.selectAdministrationPage('user', member.userId)
			}
		];
		if (member.endAt === undefined || member.endAt > this.format.now())
			actions.push({
				label: this.format.text('classEnd'),
				icon: 'action.end',
				destructive: true,
				run: () => this.end(member)
			});
		return actions;
	}

	private menu(): readonly PageRowAction[] {
		const klass = this.klass.data;
		if (klass === undefined) return [];
		return [
			{
				label: this.format.text('classAddTeacher'),
				icon: 'action.add',
				run: () => void this.addTeacher()
			},
			{
				label: this.format.text('classEdit'),
				icon: 'action.edit',
				run: () => this.edit(klass)
			}
		];
	}

	private edit(klass: Klass): void {
		this.dialog.value = this.instantiationService.createInstance(AdminFormDialog, {
			title: this.format.text('classEditTitle', { name: klass.displayName }),
			confirmLabel: this.format.text('structureSave'),
			confirmIcon: 'action.confirm',
			fields: [
				{
					kind: 'text',
					id: 'displayName',
					label: this.format.text('structureDisplayName'),
					value: klass.displayName,
					required: true
				},
				{
					kind: 'text',
					id: 'name',
					label: this.format.text('structureName'),
					value: klass.name,
					required: true
				},
				{
					kind: 'longText',
					id: 'description',
					label: this.format.text('structureDescriptionField'),
					value: klass.description
				}
			],
			submit: (values) => ({
				kind: 'updateClass',
				id: klass.id,
				expectedRevision: klass.revision,
				name: values.name as string,
				displayName: values.displayName as string,
				...(values.description === undefined
					? {}
					: { description: values.description as string })
			}),
			summary: () => [klass.displayName],
			onDidComplete: (result) => {
				this.pane.toast(
					result.kind === 'error'
						? this.format.failure(result.reason)
						: this.format.text('structureSaved', { name: klass.displayName })
				);
				void this.klass.refresh();
			}
		});
	}

	/**
	 * Enrols people who already have an account, found by name or email, from a chosen day.
	 * Anyone already in the class stays listed, marked, and is left out of the change.
	 */
	private enroll(): void {
		const name = this.klass.data?.displayName ?? '';
		const enrolled = new Set<string>();
		void readPages(this.serverData, 'classMembers', { classId: this.classId }).then(
			(members) => {
				if (members.kind === 'data')
					for (const member of members.value.items) enrolled.add(member.userId);
			}
		);
		const people = new Map<string, PagePerson>();
		const chosen = (values: AdminFormValues): readonly PagePerson[] =>
			((values.people as readonly string[] | undefined) ?? []).map((id) => people.get(id)!);
		const toEnrol = (values: AdminFormValues): readonly PagePerson[] =>
			chosen(values).filter((person) => person.note === undefined);
		this.dialog.value = this.instantiationService.createInstance(AdminFormDialog, {
			title: this.format.text('classEnrollTitle', { name }),
			description: this.format.text('classEnrollBody'),
			confirmLabel: this.format.text('classEnroll'),
			// "Enrol 2 students" once someone is chosen.
			confirmLabelFor: (values) => {
				const count = toEnrol(values).length;
				return count === 0
					? this.format.text('classEnroll')
					: this.format.counted('classEnrollConfirm', count);
			},
			confirmIcon: 'action.invite',
			fields: [
				{
					kind: 'people',
					id: 'people',
					label: this.format.text('classPerson'),
					placeholder: this.format.text('classPersonFind'),
					noMatch: this.format.text('classPersonNotFound'),
					required: true,
					search: async (text) => {
						const found = await this.searchPeople(text);
						const marked = found.map((person) =>
							enrolled.has(person.id)
								? { ...person, note: this.format.text('classAlreadyEnrolled') }
								: person
						);
						for (const person of marked) people.set(person.id, person);
						return marked;
					}
				},
				{
					kind: 'date',
					id: 'startAt',
					label: this.format.text('classEnrollFrom'),
					value: this.today(),
					required: true
				}
			],
			footnote: (values) => {
				const left = chosen(values).filter((person) => person.note !== undefined);
				return left.length === 0
					? undefined
					: this.format.counted('classEnrollLeftOut', left.length, {
							names: this.format.list(left.map((person) => person.name))
						});
			},
			submit: (values) => {
				const students = toEnrol(values);
				if (students.length === 0)
					return { field: 'people', error: this.format.text('classAlreadyEnrolled') };
				return {
					kind: 'runAcademicBatch',
					operation: 'class.enroll',
					scopeType: 'class',
					scopeId: this.classId,
					items: students.map((person, index) => ({
						key: `person-${index + 1}`,
						userId: person.id,
						startAt: values.startAt as number
					}))
				};
			},
			summary: (values) => [
				this.format.counted('classEnrolledMany', toEnrol(values).length),
				name
			],
			onDidComplete: (result) => {
				this.pane.toast(
					result.kind === 'error'
						? this.format.failure(result.reason)
						: result.kind === 'batchResult' && result.result.failed > 0
							? this.format.text('classEnrollSomeFailed', {
									failed: this.format.count(result.result.failed),
									count: this.format.count(
										result.result.failed + result.result.succeeded
									)
								})
							: result.kind === 'batchResult'
								? this.format.counted('classEnrolledMany', result.result.succeeded)
								: this.format.counted('classEnrolledMany', 1)
				);
				void this.members.refresh();
			}
		});
	}

	/** People with an account whose name, email or username matches, with their pictures. */
	private async searchPeople(text: string): Promise<readonly PagePerson[]> {
		const users = await readOnce(this.serverData, { kind: 'users', q: text, limit: 10 });
		if (users.kind !== 'data') return [];
		await this.photos.loaded(
			users.value.items.map((user) => user.id),
			400
		);
		return users.value.items.map((user) =>
			this.personOf(user.id, user.displayName, user.email)
		);
	}

	private personOf(id: string, name: string, detail?: string): PagePerson {
		const src = this.photos.get(id);
		return {
			id,
			name,
			...(detail === undefined ? {} : { detail }),
			photo: { ...(src === undefined ? {} : { src }), initials: initialsOf(name) }
		};
	}

	/** Today at local midnight. */
	private today(): number {
		const now = new Date(this.format.now());
		return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
	}

	/** The people who belong to the class's unit now, by name: the only ones who may teach it. */
	private async unitMembers(): Promise<
		readonly { readonly value: string; readonly label: string }[] | undefined
	> {
		const levelId = this.klass.data?.levelId;
		if (levelId === undefined) return undefined;
		const level = await readOnce(this.serverData, { kind: 'level', id: levelId });
		if (level.kind !== 'data') return undefined;
		const programme = await readOnce(this.serverData, {
			kind: 'programme',
			id: level.value.programmeId
		});
		if (programme.kind !== 'data') return undefined;
		const members = await readPages(this.serverData, 'unitMembers', {
			unitId: programme.value.unitId
		});
		if (members.kind !== 'data') return undefined;
		const now = this.format.now();
		// One choice per person, however many memberships they hold. A disabled account can't
		// teach, so it isn't offered.
		const people = new Map<string, string>();
		for (const member of members.value.items)
			if (
				member.disabledAt === undefined &&
				(member.endAt === undefined || member.endAt > now)
			)
				people.set(
					member.userId,
					member.user.displayName ??
						member.user.username ??
						this.format.text('rolesFormerUser')
				);
		return [...people]
			.map(([value, label]) => ({ value, label }))
			.sort((a, b) => a.label.localeCompare(b.label));
	}

	/**
	 * Teachers are members of the class's unit given a role in this class, found by name, from a
	 * chosen day. Each is a role binding at the class, sent as one batch.
	 */
	private async addTeacher(): Promise<void> {
		const [, members] = await Promise.all([this.loadRoles(), this.unitMembers()]);
		if (this._store.isDisposed) return;
		if (members === undefined) {
			this.pane.toast(this.format.failure('unavailable'));
			return;
		}
		if (members.length === 0) {
			this.pane.toast(this.format.text('classAddTeacherNoMembers'));
			return;
		}
		if (!(await this.changes.beforeTwoStep()) || this._store.isDisposed) return;
		const name = this.klass.data?.displayName ?? '';
		const choices = this.roleChoices;
		const people = members.map((member) => this.personOf(member.value, member.label));
		this.photos.load(people.map((person) => person.id));
		const chosen = (values: AdminFormValues): readonly string[] =>
			(values.people as readonly string[] | undefined) ?? [];
		this.dialog.value = this.instantiationService.createInstance(AdminFormDialog, {
			title: this.format.text('classAddTeacherTitle', { name }),
			description: this.format.text('classAddTeacherBody'),
			confirmLabel: this.format.text('classAddTeacher'),
			confirmLabelFor: (values) => {
				const count = chosen(values).length;
				return count === 0
					? this.format.text('classAddTeacher')
					: this.format.counted('classAddTeacherConfirm', count);
			},
			confirmIcon: 'action.add',
			fields: [
				{
					kind: 'people',
					id: 'people',
					label: this.format.text('classTeacherPerson'),
					placeholder: this.format.text('classTeacherFind'),
					noMatch: this.format.text('classTeacherNotMember'),
					required: true,
					// Only the unit's members may teach, so they are searched where they are.
					search: (text) => {
						const key = text.toLocaleLowerCase();
						return Promise.resolve(
							people
								.filter((person) => person.name.toLocaleLowerCase().includes(key))
								.slice(0, 10)
								.map((person) => this.personOf(person.id, person.name))
						);
					}
				},
				{
					kind: 'select',
					id: 'roleId',
					label: this.format.text('classTeacherRole'),
					value: choices[0]?.value ?? '',
					choices,
					icon: 'admin.roles',
					half: true
				},
				{
					kind: 'date',
					id: 'startAt',
					label: this.format.text('classEnrollFrom'),
					value: this.today(),
					required: true,
					half: true
				}
			],
			submit: (values) => {
				if (values.roleId === undefined || values.roleId === '')
					return { field: 'roleId', error: this.format.text('fieldRequired') };
				return {
					kind: 'runAcademicBatch',
					operation: 'role_binding.create',
					scopeType: 'class',
					scopeId: this.classId,
					items: chosen(values).map((userId, index) => ({
						key: `person-${index + 1}`,
						userId,
						roleId: String(values.roleId),
						startAt: values.startAt as number
					}))
				};
			},
			summary: (values) => [
				this.format.counted('classTeachersAdded', chosen(values).length),
				this.roleNames.get(String(values.roleId)) ?? '',
				name
			],
			onDidComplete: (result) => {
				this.pane.toast(
					result.kind === 'error'
						? this.format.failure(result.reason)
						: result.kind === 'batchResult' && result.result.failed > 0
							? this.format.text('classAddTeacherSomeFailed', {
									failed: this.format.count(result.result.failed),
									count: this.format.count(
										result.result.failed + result.result.succeeded
									)
								})
							: this.format.counted(
									'classTeachersAdded',
									result.kind === 'batchResult' ? result.result.succeeded : 1
								)
				);
				void this.teachers.refresh();
			}
		});
	}

	private teacherActions(binding: Teacher): readonly PageRowAction[] {
		const now = this.format.now();
		if (binding.endAt !== undefined && binding.endAt <= now) return [];
		return [
			{
				label: this.format.text('classRemoveTeacher'),
				icon: 'action.end',
				destructive: true,
				run: () => this.removeTeacher(binding)
			}
		];
	}

	private removeTeacher(binding: Teacher): void {
		const name = this.names.get(binding.userId) ?? '';
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: this.format.text('classRemoveTeacherTitle', { name }),
				message: this.format.text('classRemoveTeacherBody'),
				confirmLabel: this.format.text('classRemoveTeacherConfirm'),
				confirmIcon: 'action.end',
				destructive: true,
				run: () => this.changes.send({ kind: 'endRoleBinding', id: binding.id }, [name]),
				onDidComplete: (result) => {
					this.pane.toast(
						result.kind === 'error'
							? this.format.failure(result.reason)
							: this.format.text('classTeacherRemovedToast', { name })
					);
					void this.teachers.refresh();
				}
			},
			() => this.teachers.focusRow(binding.id)
		);
	}

	private end(member: Member): void {
		const name = this.names.get(member.userId) ?? '';
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: this.format.text('classEndTitle', { name }),
				message: this.format.text('classEndBody'),
				confirmLabel: this.format.text('classEndConfirm'),
				confirmIcon: 'action.end',
				destructive: true,
				run: () => this.changes.send({ kind: 'endClassMember', id: member.id }, [name]),
				onDidComplete: (result) => {
					this.pane.toast(
						result.kind === 'error'
							? this.format.failure(result.reason)
							: this.format.text('classEndedToast', { name })
					);
					void this.members.refresh();
				}
			},
			() => this.members.focusRow(member.id)
		);
	}
}
