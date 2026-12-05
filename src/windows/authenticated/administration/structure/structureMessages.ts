/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../../../shared/localization.js';

/** Text of the Structure, Class and Academic periods pages. */
export const structureMessages = Object.freeze({
	structurePeriods: defineMessage({
		id: 'administration.structure.periods',
		defaultMessage: 'Academic periods',
		description: 'Structure page action that opens Academic periods.'
	}),
	structureUnits: defineMessage({
		id: 'administration.structure.units',
		defaultMessage: 'Units',
		description: 'Heading of the tree of academic units.'
	}),
	structureNewUnit: defineMessage({
		id: 'administration.structure.unit.new',
		defaultMessage: 'New unit',
		description: 'Creates a top-level academic unit.'
	}),
	structureExpand: defineMessage({
		id: 'administration.structure.expand',
		defaultMessage: 'Show units in {name}',
		description: 'Accessible name of the button that shows a unit’s sub-units.'
	}),
	structureCollapse: defineMessage({
		id: 'administration.structure.collapse',
		defaultMessage: 'Hide units in {name}',
		description: 'Accessible name of the button that hides a unit’s sub-units.'
	}),
	structureNoUnits: defineMessage({
		id: 'administration.structure.units.none',
		defaultMessage: 'No units yet. Create the first one.',
		description: 'Shown when there are no academic units.'
	}),
	structureChooseUnit: defineMessage({
		id: 'administration.structure.unit.choose',
		defaultMessage: 'Choose a unit to see its programmes and classes.',
		description: 'Shown before a unit is chosen.'
	}),
	structurePartOf: defineMessage({
		id: 'administration.structure.unit.part.of',
		defaultMessage: 'Part of',
		description: 'Unit detail: its parent unit.'
	}),
	structureKind: defineMessage({
		id: 'administration.structure.unit.kind',
		defaultMessage: 'Kind',
		description: 'Unit detail: what kind of unit it is.'
	}),
	structureKindFaculty: defineMessage({
		id: 'administration.structure.unit.kind.faculty',
		defaultMessage: 'Faculty',
		description: 'A kind of unit.'
	}),
	structureKindSchool: defineMessage({
		id: 'administration.structure.unit.kind.school',
		defaultMessage: 'School',
		description: 'A kind of unit.'
	}),
	structureKindDepartment: defineMessage({
		id: 'administration.structure.unit.kind.department',
		defaultMessage: 'Department',
		description: 'A kind of unit.'
	}),
	structureKindOffice: defineMessage({
		id: 'administration.structure.unit.kind.office',
		defaultMessage: 'Office',
		description: 'A kind of unit.'
	}),
	structureKindOther: defineMessage({
		id: 'administration.structure.unit.kind.other',
		defaultMessage: 'Other',
		description: 'A unit of no listed kind.'
	}),
	structurePeople: defineMessage({
		id: 'administration.structure.unit.people',
		defaultMessage: 'People',
		description: 'Unit detail: who belongs to it now.'
	}),
	structurePeopleValue: defineMessage({
		id: 'administration.structure.unit.people.value',
		defaultMessage: '{count} · {groups}',
		description:
			'How many people belong to a unit and in which groups, as in "412 · 376 students, 36 staff". Some people are in more than one group.'
	}),
	structurePeopleNone: defineMessage({
		id: 'administration.structure.unit.people.none',
		defaultMessage: 'Nobody yet',
		description: 'A unit nobody belongs to now.'
	}),
	structureStudentsOne: defineMessage({
		id: 'administration.structure.unit.students.one',
		defaultMessage: '{count} student',
		description: 'Students in a unit, for one.'
	}),
	structureStudents: defineMessage({
		id: 'administration.structure.unit.students',
		defaultMessage: '{count} students',
		description: 'Students in a unit.'
	}),
	structureTeachersOne: defineMessage({
		id: 'administration.structure.unit.teachers.one',
		defaultMessage: '{count} teacher',
		description: 'Teachers in a unit, for one.'
	}),
	structureTeachers: defineMessage({
		id: 'administration.structure.unit.teachers',
		defaultMessage: '{count} teachers',
		description: 'Teachers in a unit.'
	}),
	structureStaffCount: defineMessage({
		id: 'administration.structure.unit.staff',
		defaultMessage: '{count} staff',
		description: 'Staff in a unit.'
	}),
	structureOwns: defineMessage({
		id: 'administration.structure.unit.owns',
		defaultMessage: 'Owns',
		description: 'Unit detail: the programmes and classes it holds.'
	}),
	structureMachineName: defineMessage({
		id: 'administration.structure.machine.name',
		defaultMessage: 'Name',
		description: 'Unit detail: the unit’s machine name, used in exports and integrations.'
	}),
	structureOwnsValueIn: defineMessage({
		id: 'administration.structure.owns.value.in',
		defaultMessage: '{programmes} · {classes} in {period}',
		description: 'What a unit holds, with its classes in the current academic period, as in "2 programmes · 14 classes in Autumn 2026".'
	}),
	structureClassesIn: defineMessage({
		id: 'administration.structure.classes.in',
		defaultMessage: 'Classes in {period}',
		description: 'Section with a unit’s classes in the current academic period, as in "Classes in Autumn 2026".'
	}),
	structureClassCountColumn: defineMessage({
		id: 'administration.structure.column.class.count',
		defaultMessage: 'Classes',
		description: 'Programmes table column: how many classes a programme has.'
	}),
	structureOwnsValue: defineMessage({
		id: 'administration.structure.unit.owns.value',
		defaultMessage: '{programmes} · {classes}',
		description: 'What a unit holds, as in "2 programmes · 14 classes".'
	}),
	structureOwnsNone: defineMessage({
		id: 'administration.structure.unit.owns.none',
		defaultMessage: 'Nothing yet',
		description: 'A unit with no programmes or classes.'
	}),
	structureProgrammeCountOne: defineMessage({
		id: 'administration.structure.unit.programmes.one',
		defaultMessage: '{count} programme',
		description: 'Programmes in a unit, for one.'
	}),
	structureProgrammeCount: defineMessage({
		id: 'administration.structure.unit.programmes',
		defaultMessage: '{count} programmes',
		description: 'Programmes in a unit.'
	}),
	structureClassCountOne: defineMessage({
		id: 'administration.structure.unit.classes.one',
		defaultMessage: '{count} class',
		description: 'Classes in a unit, for one.'
	}),
	structureClassCount: defineMessage({
		id: 'administration.structure.unit.classes',
		defaultMessage: '{count} classes',
		description: 'Classes in a unit.'
	}),
	structureAdministrators: defineMessage({
		id: 'administration.structure.unit.administrators',
		defaultMessage: 'Administrators',
		description: 'Unit detail: who administers it.'
	}),
	structureAdministratorsMore: defineMessage({
		id: 'administration.structure.unit.administrators.more',
		defaultMessage: '{names} and {count} more',
		description: 'The first administrators of a unit and how many more.'
	}),
	structureAdministratorsNone: defineMessage({
		id: 'administration.structure.unit.administrators.none',
		defaultMessage: 'None yet',
		description:
			'A unit nobody administers on its own; the institution’s administrators still can.'
	}),
	structureTopLevel: defineMessage({
		id: 'administration.structure.unit.top',
		defaultMessage: 'The institution',
		description: 'A unit with no parent.'
	}),
	structureDescriptionLabel: defineMessage({
		id: 'administration.structure.unit.description',
		defaultMessage: 'Description',
		description: 'Unit detail.'
	}),
	structureEdit: defineMessage({
		id: 'administration.structure.unit.edit',
		defaultMessage: 'Edit',
		description: 'Edits the chosen unit.'
	}),
	structureAddSubUnit: defineMessage({
		id: 'administration.structure.unit.add.sub',
		defaultMessage: 'Add sub-unit',
		description: 'Creates a unit under the chosen one.'
	}),
	structureArchiveUnit: defineMessage({
		id: 'administration.structure.unit.archive',
		defaultMessage: 'Archive unit',
		description: 'Archives the chosen unit after confirming.'
	}),
	structureProgrammes: defineMessage({
		id: 'administration.structure.programmes',
		defaultMessage: 'Programmes',
		description: 'Section with a unit’s programmes.'
	}),
	structureProgrammesEmptyTitle: defineMessage({
		id: 'administration.structure.programmes.empty.title',
		defaultMessage: 'No programmes in {unit}',
		description: 'Title of an empty section: A unit with no programmes.'
	}),
	structureProgrammesEmpty: defineMessage({
		id: 'administration.structure.programmes.empty',
		defaultMessage: 'A programme groups classes by year, such as BSc Computing, Year 1 to 3.',
		description: 'A unit with no programmes.'
	}),
	structureNewProgramme: defineMessage({
		id: 'administration.structure.programme.new',
		defaultMessage: 'New programme',
		description: 'Creates a programme in the chosen unit.'
	}),
	structureLevelsOf: defineMessage({
		id: 'administration.structure.levels.of',
		defaultMessage: 'Levels: {levels}',
		description: 'Detail of a programme listing its levels.'
	}),
	structureNoLevels: defineMessage({
		id: 'administration.structure.levels.none',
		defaultMessage: 'No levels yet',
		description: 'A programme with no levels.'
	}),
	structureProgrammeColumn: defineMessage({
		id: 'administration.structure.column.programme',
		defaultMessage: 'Programme',
		description: 'Column of a unit’s programmes.'
	}),
	structureYearsColumn: defineMessage({
		id: 'administration.structure.column.years',
		defaultMessage: 'Years',
		description: 'Column of how many years (levels) a programme has.'
	}),
	structureProgrammeActions: defineMessage({
		id: 'administration.structure.programme.actions',
		defaultMessage: 'Actions for {name}',
		description: 'Accessible name of a programme’s ⋯ menu.'
	}),
	structureLevels: defineMessage({
		id: 'administration.structure.levels',
		defaultMessage: 'Levels',
		description: 'Opens a programme’s levels.'
	}),
	structureLevelsTitle: defineMessage({
		id: 'administration.structure.levels.title',
		defaultMessage: 'Levels in {programme}',
		description: 'Section with one programme’s levels.'
	}),
	structureLevelsEmptyTitle: defineMessage({
		id: 'administration.structure.levels.empty.title',
		defaultMessage: 'No years yet',
		description: 'Title of an empty section: A programme with no levels.'
	}),
	structureLevelsEmpty: defineMessage({
		id: 'administration.structure.levels.empty',
		defaultMessage: 'Add the years students move through, such as Year 1 to Year 3.',
		description: 'A programme with no levels.'
	}),
	structureNewLevel: defineMessage({
		id: 'administration.structure.level.new',
		defaultMessage: 'Add level',
		description: 'Creates a level in the chosen programme.'
	}),
	structureClasses: defineMessage({
		id: 'administration.structure.classes',
		defaultMessage: 'Classes',
		description: 'Section with a unit’s classes.'
	}),
	structureClassesEmptyTitle: defineMessage({
		id: 'administration.structure.classes.empty.title',
		defaultMessage: 'No classes in {unit}',
		description: 'Title of an empty section: A unit with no classes.'
	}),
	structureClassesEmpty: defineMessage({
		id: 'administration.structure.classes.empty',
		defaultMessage:
			'Classes belong to one period. Add one, or move students on from last period.',
		description: 'A unit with no classes.'
	}),
	structureNewClass: defineMessage({
		id: 'administration.structure.class.new',
		defaultMessage: 'New class',
		description: 'Creates a class in the chosen unit.'
	}),
	structureClassColumn: defineMessage({
		id: 'administration.structure.column.class',
		defaultMessage: 'Class',
		description: 'Classes table column.'
	}),
	structureLevelColumn: defineMessage({
		id: 'administration.structure.column.level',
		defaultMessage: 'Programme and year',
		description: 'Classes table column: the programme and the year a class belongs to.'
	}),
	structureStudentsColumn: defineMessage({
		id: 'administration.structure.column.students',
		defaultMessage: 'Students',
		description: "Column of a unit's classes: how many students each has."
	}),
	structurePeriodColumn: defineMessage({
		id: 'administration.structure.column.period',
		defaultMessage: 'Period',
		description: 'Classes table column.'
	}),
	structureRename: defineMessage({
		id: 'administration.structure.rename',
		defaultMessage: 'Rename',
		description: 'Renames a programme or level.'
	}),
	structureArchive: defineMessage({
		id: 'administration.structure.archive',
		defaultMessage: 'Archive',
		description: 'Archives a programme, level or class after confirming.'
	}),
	structureArchiveTitle: defineMessage({
		id: 'administration.structure.archive.title',
		defaultMessage: 'Archive {name}?',
		description: 'Confirmation title before archiving.'
	}),
	structureArchiveBody: defineMessage({
		id: 'administration.structure.archive.body',
		defaultMessage:
			'It’s hidden from new work and kept in history. Anything still inside it has to be archived first.',
		description: 'Confirmation body before archiving.'
	}),
	structureArchiveConfirm: defineMessage({
		id: 'administration.structure.archive.confirm',
		defaultMessage: 'Archive',
		description: 'Confirms archiving.'
	}),
	structureArchived: defineMessage({
		id: 'administration.structure.archived',
		defaultMessage: '{name} is archived',
		description: 'Toast after archiving.'
	}),
	structureSaved: defineMessage({
		id: 'administration.structure.saved',
		defaultMessage: '{name} is saved',
		description: 'Toast after a create or edit.'
	}),
	structureName: defineMessage({
		id: 'administration.structure.field.name',
		defaultMessage: 'Short name',
		description: 'Field: an identifier-like name such as CS.'
	}),
	structureDisplayName: defineMessage({
		id: 'administration.structure.field.display.name',
		defaultMessage: 'Name',
		description: 'Field: the name people see.'
	}),
	structureDescriptionField: defineMessage({
		id: 'administration.structure.field.description',
		defaultMessage: 'Description',
		description: 'Field: an optional description.'
	}),
	structureLevel: defineMessage({
		id: 'administration.structure.field.level',
		defaultMessage: 'Programme level',
		description: 'Field: which level a class belongs to.'
	}),
	structurePeriod: defineMessage({
		id: 'administration.structure.field.period',
		defaultMessage: 'Academic period',
		description: 'Field: which period a class runs in.'
	}),
	structureNewUnitTitle: defineMessage({
		id: 'administration.structure.unit.new.title',
		defaultMessage: 'New unit',
		description: 'Title of the dialog that creates a top-level unit.'
	}),
	structureSubUnitTitle: defineMessage({
		id: 'administration.structure.unit.sub.title',
		defaultMessage: 'New unit in {name}',
		description: 'Title of the dialog that creates a sub-unit.'
	}),
	structureEditUnitTitle: defineMessage({
		id: 'administration.structure.unit.edit.title',
		defaultMessage: 'Edit {name}',
		description: 'Title of the dialog that edits a unit.'
	}),
	structureNewProgrammeTitle: defineMessage({
		id: 'administration.structure.programme.new.title',
		defaultMessage: 'New programme in {name}',
		description: 'Title of the dialog that creates a programme.'
	}),
	structureRenameTitle: defineMessage({
		id: 'administration.structure.rename.title',
		defaultMessage: 'Rename {name}',
		description: 'Title of the dialog that renames a programme or level.'
	}),
	structureNewLevelTitle: defineMessage({
		id: 'administration.structure.level.new.title',
		defaultMessage: 'New level in {name}',
		description: 'Title of the dialog that creates a level.'
	}),
	structureNewClassTitle: defineMessage({
		id: 'administration.structure.class.new.title',
		defaultMessage: 'New class in {name}',
		description: 'Title of the dialog that creates a class.'
	}),
	structureCreate: defineMessage({
		id: 'administration.structure.create',
		defaultMessage: 'Create',
		description: 'Confirms creating a unit, programme, level or class.'
	}),
	structureSave: defineMessage({
		id: 'administration.structure.save',
		defaultMessage: 'Save',
		description: 'Confirms an edit.'
	}),
	structureNeedsLevel: defineMessage({
		id: 'administration.structure.needs.level',
		defaultMessage: 'Add a programme and a level first.',
		description: 'Shown when a class cannot be created yet.'
	}),
	classTrail: defineMessage({
		id: 'administration.structure.class.trail',
		defaultMessage: 'Structure',
		description: 'The trail step back to Structure.'
	}),
	classStudents: defineMessage({
		id: 'administration.structure.class.students',
		defaultMessage: 'Students',
		description: 'Section with a class’s members.'
	}),
	classStudentsEmptyTitle: defineMessage({
		id: 'administration.structure.class.students.empty.title',
		defaultMessage: 'No students yet',
		description: 'Title of an empty section: A class with no members.'
	}),
	classStudentsEmpty: defineMessage({
		id: 'administration.structure.class.students.empty',
		defaultMessage: 'Enrol people who already have an account, or invite them by email.',
		description: 'A class with no members.'
	}),
	classEnrollment: defineMessage({
		id: 'administration.structure.class.enrollment',
		defaultMessage: 'Enrolment',
		description: 'Filter: current enrolments or all of them.'
	}),
	classCurrent: defineMessage({
		id: 'administration.structure.class.current',
		defaultMessage: 'Current',
		description: 'Filter choice: current enrolments.'
	}),
	classHistory: defineMessage({
		id: 'administration.structure.class.history',
		defaultMessage: 'Including ended',
		description: 'Filter choice: every enrolment.'
	}),
	classStudentColumn: defineMessage({
		id: 'administration.structure.class.column.student',
		defaultMessage: 'Student',
		description: 'Class members column.'
	}),
	classViews: defineMessage({
		id: 'administration.class.page.views',
		defaultMessage: 'Views of the class',
		description: 'Accessible name of the class tabs.'
	}),
	classTabStudents: defineMessage({
		id: 'administration.class.page.tab.students',
		defaultMessage: 'Students',
		description: 'Class tab: the students enrolled.'
	}),
	classTabTeachers: defineMessage({
		id: 'administration.class.page.tab.teachers',
		defaultMessage: 'Teachers',
		description: 'Class tab: people with a role in the class.'
	}),
	classTabInvitations: defineMessage({
		id: 'administration.class.page.tab.invitations',
		defaultMessage: 'Invitations',
		description: 'Class tab: pending invitations to the class.'
	}),
	classTeachers: defineMessage({
		id: 'administration.class.page.teachers',
		defaultMessage: 'Teachers',
		description: 'Accessible name of the class teachers table.'
	}),
	classTeacherColumn: defineMessage({
		id: 'administration.class.page.column.teacher',
		defaultMessage: 'Teacher',
		description: 'Column of a class teacher.'
	}),
	classRoleColumn: defineMessage({
		id: 'administration.class.page.column.role',
		defaultMessage: 'Role',
		description: 'Column of a teacher’s role in the class.'
	}),
	classSinceColumn: defineMessage({
		id: 'administration.class.page.column.since',
		defaultMessage: 'Since',
		description: 'Column of when a role in the class started.'
	}),
	classTeachersEmptyTitle: defineMessage({
		id: 'administration.class.page.teachers.empty.title',
		defaultMessage: 'No teachers yet',
		description: 'Title of an empty section: Empty teachers tab.'
	}),
	classTeachersEmpty: defineMessage({
		id: 'administration.class.page.teachers.empty',
		defaultMessage:
			'Add someone who teaches this class. They can then run its sittings and review its work.',
		description: 'Empty teachers tab.'
	}),
	classInvitations: defineMessage({
		id: 'administration.class.page.invitations',
		defaultMessage: 'Invitations to this class',
		description: 'Accessible name of the class invitations table.'
	}),
	classInviteeColumn: defineMessage({
		id: 'administration.class.page.column.invitee',
		defaultMessage: 'Invitee',
		description: 'Column of an invited address.'
	}),
	classExpiresColumn: defineMessage({
		id: 'administration.class.page.column.expires',
		defaultMessage: 'Expires',
		description: 'Column of when an invitation expires.'
	}),
	classInvitationsEmptyTitle: defineMessage({
		id: 'administration.class.page.invitations.empty.title',
		defaultMessage: 'No pending invitations',
		description: 'Title of an empty section: Empty invitations tab.'
	}),
	classInvitationsEmpty: defineMessage({
		id: 'administration.class.page.invitations.empty',
		defaultMessage: 'People you invite to this class show here until they accept.',
		description: 'Empty invitations tab.'
	}),
	classEnrolledColumn: defineMessage({
		id: 'administration.structure.class.column.enrolled',
		defaultMessage: 'Enrolled',
		description: 'Class members column.'
	}),
	classStatusColumn: defineMessage({
		id: 'administration.structure.class.column.status',
		defaultMessage: 'Status',
		description: 'Class members column.'
	}),
	classEnrolled: defineMessage({
		id: 'administration.structure.class.enrolled',
		defaultMessage: 'Enrolled',
		description: 'A current enrolment.'
	}),
	classEnded: defineMessage({
		id: 'administration.structure.class.ended',
		defaultMessage: 'Ended {date}',
		description: 'An ended enrolment.'
	}),
	classEnroll: defineMessage({
		id: 'administration.structure.class.enroll',
		defaultMessage: 'Enrol students',
		description: 'Opens the dialog that enrols an existing account.'
	}),
	classEnrollTitle: defineMessage({
		id: 'administration.structure.class.enroll.title',
		defaultMessage: 'Enrol students in {name}',
		description: 'Title of the enrol dialog.'
	}),
	classEnrollBody: defineMessage({
		id: 'administration.structure.class.enroll.body',
		defaultMessage:
			'Find people who already have an account. To add someone new, invite them instead.',
		description: 'Body of the enrol dialog.'
	}),
	classPerson: defineMessage({
		id: 'administration.structure.class.person',
		defaultMessage: 'Students',
		description: 'Field: who to enrol.'
	}),
	classPersonNotFound: defineMessage({
		id: 'administration.structure.class.person.not.found',
		defaultMessage: 'Nobody with an account matches.',
		description: 'Error when the person is not found.'
	}),
	classEnrollConfirm: defineMessage({
		id: 'administration.structure.class.enroll.confirm',
		defaultMessage: 'Enrol {count} students',
		description: 'Confirms enrolling.'
	}),
	classEnrollConfirmOne: defineMessage({
		id: 'administration.structure.class.enroll.confirm.one',
		defaultMessage: 'Enrol {count} student',
		description: 'Confirms enrolling the chosen students. One student.'
	}),
	classPersonFind: defineMessage({
		id: 'administration.structure.class.person.find',
		defaultMessage: 'Find by name or email',
		description: 'Placeholder of the field that finds people to enrol or add.'
	}),
	classEnrollFrom: defineMessage({
		id: 'administration.structure.class.enroll.from',
		defaultMessage: 'From',
		description: 'Field: the day the enrolment or teaching starts.'
	}),
	classAlreadyEnrolled: defineMessage({
		id: 'administration.structure.class.already.enrolled',
		defaultMessage: 'Already enrolled',
		description: 'Beside someone chosen to enrol who is already in the class.'
	}),
	classEnrollLeftOutOne: defineMessage({
		id: 'administration.structure.class.enroll.left.out.one',
		defaultMessage: '{names} is already in the class and is left out.',
		description: 'Beside the enrol dialog’s buttons: one chosen person is already enrolled.'
	}),
	classEnrollLeftOut: defineMessage({
		id: 'administration.structure.class.enroll.left.out',
		defaultMessage: '{names} are already in the class and are left out.',
		description:
			'Beside the enrol dialog’s buttons: several chosen people are already enrolled.'
	}),
	classEnrolledManyOne: defineMessage({
		id: 'administration.structure.class.enrolled.many.one',
		defaultMessage: '{count} student is enrolled',
		description: 'Toast after enrolling one student.'
	}),
	classEnrolledMany: defineMessage({
		id: 'administration.structure.class.enrolled.many',
		defaultMessage: '{count} students are enrolled',
		description: 'Toast after enrolling several students.'
	}),
	classEnrollSomeFailed: defineMessage({
		id: 'administration.structure.class.enroll.some.failed',
		defaultMessage:
			'{failed} of {count} couldn’t be enrolled. They may need a student affiliation first.',
		description: 'Toast when some of the chosen students could not be enrolled.'
	}),
	classAddTeacher: defineMessage({
		id: 'administration.structure.class.teacher.add',
		defaultMessage: 'Add teacher',
		description: 'Action: give someone a role in this class.'
	}),
	classAddTeacherTitle: defineMessage({
		id: 'administration.structure.class.teacher.add.title',
		defaultMessage: 'Add a teacher to {name}',
		description: 'Title of the dialog that adds a teacher; name is the class.'
	}),
	classTeacherPerson: defineMessage({
		id: 'administration.structure.class.teacher.person',
		defaultMessage: 'Teachers',
		description: 'Field: which member of the class’s unit teaches it.'
	}),
	classAddTeacherNoMembers: defineMessage({
		id: 'administration.structure.class.teacher.no.members',
		defaultMessage: 'No one belongs to this class’s unit yet. Add them to the unit first.',
		description: 'Why no teacher can be added: teachers come from the unit’s members.'
	}),
	classAddTeacherBody: defineMessage({
		id: 'administration.structure.class.teacher.add.body',
		defaultMessage:
			'Choose from the members of this class’s unit. They can run its sittings and review its work, as far as their role allows.',
		description: 'Explains what adding a teacher does.'
	}),
	classTeacherRole: defineMessage({
		id: 'administration.structure.class.teacher.role',
		defaultMessage: 'Role',
		description: 'Field: which role they hold in this class.'
	}),
	classAddTeacherConfirm: defineMessage({
		id: 'administration.structure.class.teacher.add.confirm',
		defaultMessage: 'Add {count} teachers',
		description: 'Confirms adding a teacher.'
	}),
	classAddTeacherConfirmOne: defineMessage({
		id: 'administration.structure.class.add.teacher.confirm.one',
		defaultMessage: 'Add {count} teacher',
		description: 'Confirms adding the chosen teachers. One teacher.'
	}),
	classTeacherFind: defineMessage({
		id: 'administration.structure.class.teacher.find',
		defaultMessage: 'Find by name',
		description: 'Placeholder of the field that finds members of a class’s unit to teach it.'
	}),
	classTeacherNotMember: defineMessage({
		id: 'administration.structure.class.teacher.not.member',
		defaultMessage: 'Nobody in this class’s unit matches.',
		description: 'Shown when no member of the class’s unit matches the name typed.'
	}),
	classTeachersAddedOne: defineMessage({
		id: 'administration.structure.class.teachers.added.one',
		defaultMessage: '{count} teacher is added',
		description: 'Toast after adding one teacher.'
	}),
	classTeachersAdded: defineMessage({
		id: 'administration.structure.class.teachers.added',
		defaultMessage: '{count} teachers are added',
		description: 'Toast after adding several teachers.'
	}),
	classAddTeacherSomeFailed: defineMessage({
		id: 'administration.structure.class.add.teacher.some.failed',
		defaultMessage: '{failed} of {count} couldn’t be added.',
		description: 'Toast when some of the chosen teachers could not be added.'
	}),
	classRemoveTeacher: defineMessage({
		id: 'administration.structure.class.teacher.remove',
		defaultMessage: 'Remove from class',
		description: 'Row action: end a teacher’s role in this class.'
	}),
	classRemoveTeacherTitle: defineMessage({
		id: 'administration.structure.class.teacher.remove.title',
		defaultMessage: 'Remove {name} from this class?',
		description: 'Title of the confirmation to remove a teacher.'
	}),
	classRemoveTeacherBody: defineMessage({
		id: 'administration.structure.class.teacher.remove.body',
		defaultMessage: 'Their role in this class ends now. Roles they hold elsewhere stay.',
		description: 'Explains removing a teacher.'
	}),
	classRemoveTeacherConfirm: defineMessage({
		id: 'administration.structure.class.teacher.remove.confirm',
		defaultMessage: 'Remove',
		description: 'Confirms removing a teacher.'
	}),
	classTeacherRemovedToast: defineMessage({
		id: 'administration.structure.class.teacher.removed.toast',
		defaultMessage: '{name} no longer teaches this class',
		description: 'Toast after removing a teacher.'
	}),
	classInviteTeacher: defineMessage({
		id: 'administration.structure.class.invite.teacher',
		defaultMessage: 'Invite a teacher',
		description: 'Opens the invitation dialog for teachers, on a class’s Teachers tab.'
	}),
	classInvite: defineMessage({
		id: 'administration.structure.class.invite',
		defaultMessage: 'Invite students',
		description: 'Opens the invitation dialog.'
	}),
	classEnd: defineMessage({
		id: 'administration.structure.class.end',
		defaultMessage: 'End enrolment',
		description: 'Ends an enrolment after confirming.'
	}),
	classEndTitle: defineMessage({
		id: 'administration.structure.class.end.title',
		defaultMessage: 'End {name}’s enrolment?',
		description: 'Confirmation title before ending an enrolment.'
	}),
	classEndBody: defineMessage({
		id: 'administration.structure.class.end.body',
		defaultMessage: 'They leave the class now. Their submissions and results are kept.',
		description: 'Confirmation body before ending an enrolment.'
	}),
	classEndConfirm: defineMessage({
		id: 'administration.structure.class.end.confirm',
		defaultMessage: 'End enrolment',
		description: 'Confirms ending an enrolment.'
	}),
	classEndedToast: defineMessage({
		id: 'administration.structure.class.ended.toast',
		defaultMessage: '{name} left the class',
		description: 'Toast after ending an enrolment.'
	}),
	classUnknownPerson: defineMessage({
		id: 'administration.structure.class.unknown.person',
		defaultMessage: 'Someone you can’t see',
		description: 'A member whose account cannot be read.'
	}),
	classEdit: defineMessage({
		id: 'administration.structure.class.edit',
		defaultMessage: 'Edit',
		description: 'Edits the class.'
	}),
	classEditTitle: defineMessage({
		id: 'administration.structure.class.edit.title',
		defaultMessage: 'Edit {name}',
		description: 'Title of the dialog that edits a class.'
	}),
	classMore: defineMessage({
		id: 'administration.structure.class.more',
		defaultMessage: 'More actions',
		description: 'Accessible name of the class’s menu button.'
	}),
	periodsFind: defineMessage({
		id: 'administration.structure.periods.find',
		defaultMessage: 'Find a period',
		description: 'Search field above the academic periods.'
	}),
	periodsNew: defineMessage({
		id: 'administration.structure.periods.new',
		defaultMessage: 'New period',
		description: 'Creates an academic period.'
	}),
	periodsTable: defineMessage({
		id: 'administration.structure.periods.table',
		defaultMessage: 'Academic periods',
		description: 'Accessible name of the periods table.'
	}),
	periodsName: defineMessage({
		id: 'administration.structure.periods.column.name',
		defaultMessage: 'Period',
		description: 'Periods column.'
	}),
	periodsOwner: defineMessage({
		id: 'administration.structure.periods.column.owner',
		defaultMessage: 'Owner',
		description: 'Periods filter: whether a period belongs to the institution or a unit.'
	}),
	periodsDates: defineMessage({
		id: 'administration.structure.periods.column.dates',
		defaultMessage: 'Dates',
		description: 'Periods column.'
	}),
	periodsStatus: defineMessage({
		id: 'administration.structure.periods.column.status',
		defaultMessage: 'Status',
		description: 'Periods column.'
	}),
	periodsCurrent: defineMessage({
		id: 'administration.structure.periods.current',
		defaultMessage: 'Current',
		description: 'A period running now.'
	}),
	periodsNext: defineMessage({
		id: 'administration.structure.periods.next',
		defaultMessage: 'Next',
		description: 'Status of the soonest academic period still to start.'
	}),
	periodsOwnedNote: defineMessage({
		id: 'administration.structure.periods.owned.note',
		defaultMessage: 'A period owned by a unit is only offered to that unit’s classes.',
		description: 'Explains academic periods above their table.'
	}),
	periodsUpcoming: defineMessage({
		id: 'administration.structure.periods.upcoming',
		defaultMessage: 'Planned',
		description: 'A period starting later.'
	}),
	periodsPast: defineMessage({
		id: 'administration.structure.periods.past',
		defaultMessage: 'Past',
		description: 'A period that has ended.'
	}),
	periodsArchivedState: defineMessage({
		id: 'administration.structure.periods.archived',
		defaultMessage: 'Archived',
		description: 'An archived period.'
	}),
	periodsDateRange: defineMessage({
		id: 'administration.structure.periods.range',
		defaultMessage: '{start} – {end}',
		description: 'A period’s dates.'
	}),
	periodsEmpty: defineMessage({
		id: 'administration.structure.periods.empty',
		defaultMessage: 'No academic periods yet',
		description: 'Title of the empty list of academic periods.'
	}),
	periodsEmptyText: defineMessage({
		id: 'administration.structure.periods.empty.text',
		defaultMessage: 'Create the first term or year, then give classes their period.',
		description: 'Explains the empty list of academic periods.'
	}),
	unitMemberDetailDisabled: defineMessage({
		id: 'administration.structure.unit.member.detail.disabled',
		defaultMessage: '{contact} · {disabled}',
		description:
			'Under a unit member whose account is disabled: their email or username, then "Disabled".'
	}),
	periodsYear: defineMessage({
		id: 'administration.structure.periods.filter.year',
		defaultMessage: 'Year',
		description: 'Periods filter: the academic year the periods fall in.'
	}),
	periodsYearAny: defineMessage({
		id: 'administration.structure.periods.filter.year.any',
		defaultMessage: 'Any year',
		description: 'Periods filter choice: periods of every year.'
	}),
	periodsYearName: defineMessage({
		id: 'administration.structure.periods.filter.year.name',
		defaultMessage: '{start}–{end}',
		description:
			'An academic year from September to September, such as 2026–27. {start} is the year it starts, {end} the last two digits of the next year.'
	}),
	periodsNoMatch: defineMessage({
		id: 'administration.structure.periods.empty.filtered',
		defaultMessage: 'No periods match',
		description: 'Shown when the search finds nothing.'
	}),
	periodsNewTitle: defineMessage({
		id: 'administration.structure.periods.new.title',
		defaultMessage: 'New academic period',
		description: 'Title of the dialog that creates a period.'
	}),
	periodsEditTitle: defineMessage({
		id: 'administration.structure.periods.edit.title',
		defaultMessage: 'Edit {name}',
		description: 'Title of the dialog that edits a period.'
	}),
	periodsNewDescription: defineMessage({
		id: 'administration.structure.periods.new.description',
		defaultMessage: 'A term or year that classes run in. Exams are planned inside it.',
		description: 'Under the title of the dialog that creates an academic period.'
	}),
	structureNameHint: defineMessage({
		id: 'administration.structure.name.hint',
		defaultMessage: 'Shown where space is tight.',
		description: 'Under the short name of a unit, programme or role.'
	}),
	structureOptional: defineMessage({
		id: 'administration.structure.optional',
		defaultMessage: 'Optional.',
		description: 'Under a field that may be left empty.'
	}),
	structureNewUnitDescription: defineMessage({
		id: 'administration.structure.unit.new.description',
		defaultMessage:
			'A unit is a faculty, department or office. People belong to units, and roles are granted in them.',
		description: 'Under the title of the dialog that creates a unit.'
	}),
	structureCreateUnit: defineMessage({
		id: 'administration.structure.unit.create',
		defaultMessage: 'Create unit',
		description: 'Button that creates a unit.'
	}),
	periodsAllOf: defineMessage({
		id: 'administration.structure.periods.for.institution',
		defaultMessage: 'All of {institution}',
		description:
			'The choice of a period for the whole institution, as All of Northbridge University.'
	}),
	periodsForHint: defineMessage({
		id: 'administration.structure.periods.for.hint',
		defaultMessage: 'A period for one unit is only offered to that unit’s classes.',
		description: 'Under the choice of who an academic period is for.'
	}),
	periodsCreate: defineMessage({
		id: 'administration.structure.periods.create',
		defaultMessage: 'Create period',
		description: 'Button that creates an academic period.'
	}),
	periodsOwnerField: defineMessage({
		id: 'administration.structure.periods.owner',
		defaultMessage: 'For',
		description: 'Field: the institution or a unit.'
	}),
	periodsInstitution: defineMessage({
		id: 'administration.structure.periods.institution',
		defaultMessage: 'The whole institution',
		description: 'Period owner choice.'
	}),
	periodsStart: defineMessage({
		id: 'administration.structure.periods.start',
		defaultMessage: 'Starts',
		description: 'Field: the first day.'
	}),
	periodsEnd: defineMessage({
		id: 'administration.structure.periods.end',
		defaultMessage: 'Ends',
		description: 'Field: the last day.'
	}),
	structureViews: defineMessage({
		id: 'administration.structure.views',
		defaultMessage: 'What to show for this unit',
		description: 'Accessible name of the tabs under a unit.'
	}),
	structureTabContents: defineMessage({
		id: 'administration.structure.tab.contents',
		defaultMessage: 'Programmes and classes',
		description: 'Tab of a unit’s programmes and classes.'
	}),
	structureTabMembers: defineMessage({
		id: 'administration.structure.tab.members',
		defaultMessage: 'Members',
		description: 'Tab of the people who belong to a unit.'
	}),
	unitMembers: defineMessage({
		id: 'administration.unit.members',
		defaultMessage: 'Members',
		description: 'Section and table of a unit’s members.'
	}),
	unitMembersDescription: defineMessage({
		id: 'administration.unit.members.description',
		defaultMessage:
			'Staff who belong to this unit. Belonging grants nothing on its own; roles do.',
		description: 'Explains unit membership.'
	}),
	unitMemberFormer: defineMessage({
		id: 'administration.unit.member.former',
		defaultMessage: 'A former user',
		description: 'Name shown for a unit member whose account was removed.'
	}),
	unitMemberColumn: defineMessage({
		id: 'administration.unit.member.column',
		defaultMessage: 'Member',
		description: 'Column naming a unit member.'
	}),
	unitRolesHere: defineMessage({
		id: 'administration.unit.roles.here',
		defaultMessage: 'Roles here',
		description: 'Column of the roles a member holds in this unit.'
	}),
	unitSince: defineMessage({
		id: 'administration.unit.since',
		defaultMessage: 'Since',
		description: 'Column of when someone joined a unit.'
	}),
	unitNoRoleHere: defineMessage({
		id: 'administration.unit.no.role.here',
		defaultMessage: 'No role here',
		description: 'A member who holds no role in the unit.'
	}),
	unitMembersEmptyTitle: defineMessage({
		id: 'administration.unit.members.empty.title',
		defaultMessage: 'No members yet',
		description: 'Title of an empty section: A unit without members.'
	}),
	unitMembersEmpty: defineMessage({
		id: 'administration.unit.members.empty',
		defaultMessage:
			'Staff who belong to this unit show here. Students join through their classes.',
		description: 'A unit without members.'
	}),
	unitAddMember: defineMessage({
		id: 'administration.unit.add.member',
		defaultMessage: 'Add member',
		description: 'Adds a person to a unit.'
	}),
	unitAddMemberTitle: defineMessage({
		id: 'administration.unit.add.member.title',
		defaultMessage: 'Add a member to {unit}',
		description: 'Title of the dialog that adds a unit member.'
	}),
	unitAddMemberBody: defineMessage({
		id: 'administration.unit.add.member.body',
		defaultMessage:
			'They belong to the unit from today. To let them do something here, grant them a role too.',
		description: 'Explains adding a unit member.'
	}),
	unitAddMemberField: defineMessage({
		id: 'administration.unit.add.member.field',
		defaultMessage: 'Username or email',
		description: 'Label of the person to add.'
	}),
	unitAddMemberNotFound: defineMessage({
		id: 'administration.unit.add.member.not.found',
		defaultMessage: 'No account has this username or email.',
		description: 'Error when the person isn’t found.'
	}),
	unitMemberAdded: defineMessage({
		id: 'administration.unit.member.added',
		defaultMessage: '{name} is now a member',
		description: 'Toast after adding a unit member.'
	}),
	unitEndMember: defineMessage({
		id: 'administration.unit.end.member',
		defaultMessage: 'End membership',
		description: 'Ends someone’s membership of a unit.'
	}),
	unitEndMemberTitle: defineMessage({
		id: 'administration.unit.end.member.title',
		defaultMessage: 'End {name}’s membership?',
		description: 'Confirms ending a unit membership.'
	}),
	unitEndMemberBody: defineMessage({
		id: 'administration.unit.end.member.body',
		defaultMessage: 'They stop belonging to this unit today. Their roles elsewhere stay.',
		description: 'Explains ending a unit membership.'
	}),
	unitEndMemberConfirm: defineMessage({
		id: 'administration.unit.end.member.confirm',
		defaultMessage: 'End membership',
		description: 'Confirms ending a unit membership.'
	}),
	unitMemberEnded: defineMessage({
		id: 'administration.unit.member.ended',
		defaultMessage: '{name} no longer belongs here',
		description: 'Toast after ending a unit membership.'
	})
});
