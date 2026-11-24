import { defineMessage } from '../../../base/common/localization.js';

export const examActivityMessages = {
	activity: defineMessage({
		id: 'exams.page.activity',
		defaultMessage: 'My exams',
		description: 'Own examination activity page.'
	}),
	management: defineMessage({
		id: 'exams.page.management',
		defaultMessage: 'Exam management',
		description: 'Authorized management area.'
	}),
	future: defineMessage({
		id: 'exams.page.future',
		defaultMessage: 'This area is not available in Proctor Desktop yet.',
		description: 'Honest state for management pages not implemented in this release.'
	}),
	scopes: defineMessage({
		id: 'exams.page.scopes',
		defaultMessage: 'Your management access',
		description: 'Server-projected management scope summary.'
	}),
	moreScopes: defineMessage({
		id: 'exams.page.scopes.more',
		defaultMessage: 'You also have access to other areas.',
		description: 'Bounded summary has more scopes.'
	}),
	unavailable: defineMessage({
		id: 'exams.error.unavailable',
		defaultMessage: 'Could not load the latest information. Try refreshing.',
		description: 'Recoverable read failure.'
	}),
	restricted: defineMessage({
		id: 'exams.error.restricted',
		defaultMessage: 'You no longer have access to this area.',
		description: 'Server denied current access.'
	}),
	sessionEnded: defineMessage({
		id: 'exams.error.session.ended',
		defaultMessage: 'Your session has ended. Sign in again to continue.',
		description: 'Bound session is no longer valid.'
	}),
	notFound: defineMessage({
		id: 'exams.error.not.found',
		defaultMessage: 'This result is no longer available.',
		description: 'Released projection removed or no longer accessible.'
	}),
	invalidCursor: defineMessage({
		id: 'exams.error.cursor',
		defaultMessage: 'The list has changed. Refresh to load it again.',
		description: 'Server rejected stale pagination.'
	}),
	noAffiliationTitle: defineMessage({
		id: 'exams.access.no.affiliation.title',
		defaultMessage: 'No current affiliation',
		description: 'Title of the rail note when the server lists no current affiliation.'
	}),
	noAffiliation: defineMessage({
		id: 'exams.access.no.affiliation',
		defaultMessage:
			'Your institution doesn’t list you as a student, teacher or staff member right now, so Exams has nothing to show. An administrator adds this; Proctor updates on its own when they do.',
		description: 'Server context has no current affiliation.'
	}),
	noAccessTitle: defineMessage({
		id: 'exams.access.none.title',
		defaultMessage: 'No access assigned',
		description: 'Title of the rail note when the server assigns no product access.'
	}),
	noAccess: defineMessage({
		id: 'exams.access.none',
		defaultMessage:
			'No exam or management access is assigned to your account. An administrator grants it; Proctor updates on its own when they do.',
		description: 'Server context has no assigned product access.'
	}),
	accessProblem: defineMessage({
		id: 'exams.access.problem',
		defaultMessage: 'Proctor couldn’t check your access',
		description: 'Title of the rail note when the server could not be read.'
	})
};
