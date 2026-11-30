/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../../vs/base/common/localization.js';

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
	conflict: defineMessage({
		id: 'exams.error.conflict',
		defaultMessage:
			'This changed while you were looking at it. Check it again, then try again.',
		description: 'A change met a newer version of the record.'
	}),
	invalid: defineMessage({
		id: 'exams.error.invalid',
		defaultMessage: 'That can’t be done in the state it’s in now.',
		description: 'The server refused a change as not allowed now.'
	}),
	unconfirmed: defineMessage({
		id: 'exams.error.unconfirmed',
		defaultMessage:
			'Proctor couldn’t confirm the change. Check whether it happened before trying again.',
		description: 'A change whose reply was lost.'
	}),
	cancelled: defineMessage({
		id: 'exams.error.cancelled',
		defaultMessage: 'Nothing was changed.',
		description: 'The person stopped a change.'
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
	}),
	newsResult: defineMessage({
		id: 'exams.news.result',
		defaultMessage: 'Your {exam} result is out',
		description: 'Notification when the result of an exam the person sat is released.'
	}),
	newsOpensAt: defineMessage({
		id: 'exams.news.opens.at',
		defaultMessage: '{exam} opens at {time}',
		description: 'Notification shortly before an exam the person sits opens; time is "17:50".'
	}),
	newsAttention: defineMessage({
		id: 'exams.news.attention',
		defaultMessage: '{count} candidates need a look',
		description:
			'Notification when candidates in a live sitting the person manages need a look.'
	}),
	newsAttentionOne: defineMessage({
		id: 'exams.news.attention.one',
		defaultMessage: '{count} candidate needs a look',
		description: 'Notification when one candidate in a live sitting needs a look.'
	})
};
