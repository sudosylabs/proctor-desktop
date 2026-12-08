/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../../../shared/localization.js';

/** Text of the Assistant and Code environments pages. */
export const executionMessages = Object.freeze({
	assistantTitle: defineMessage({
		id: 'administration.assistant.title',
		defaultMessage: 'Assistant',
		description: 'Heading of the page of AI assistant profiles.'
	}),
	assistantDescription: defineMessage({
		id: 'administration.assistant.description',
		defaultMessage:
			'The AI models candidates can work with, at the level each exam allows. A profile is fixed once saved: to change one, add a new profile and retire the old one.',
		description: 'Under the Assistant heading.'
	}),
	assistantNew: defineMessage({
		id: 'administration.assistant.new',
		defaultMessage: 'New profile',
		description: 'Button that adds an assistant profile.'
	}),
	assistantTable: defineMessage({
		id: 'administration.assistant.table',
		defaultMessage: 'Assistant profiles',
		description: 'Accessible name of the table of assistant profiles.'
	}),
	assistantNote: defineMessage({
		id: 'administration.assistant.note',
		defaultMessage:
			'Candidates are never named to a provider. Published exams keep the profile they were published with, even after it’s retired.',
		description: 'Under the table of assistant profiles.'
	}),
	assistantProfile: defineMessage({
		id: 'administration.assistant.column.profile',
		defaultMessage: 'Profile',
		description: 'Column heading: the profile’s name, model and provider.'
	}),
	assistantLevel: defineMessage({
		id: 'administration.assistant.column.level',
		defaultMessage: 'Highest level',
		description: 'Column heading: the most the assistant may do.'
	}),
	assistantKeeps: defineMessage({
		id: 'administration.assistant.column.keeps',
		defaultMessage: 'Provider keeps',
		description: 'Column heading: what the model provider keeps of what is sent.'
	}),
	assistantAttempts: defineMessage({
		id: 'administration.assistant.column.attempts',
		defaultMessage: 'Attempts',
		description: 'Column heading: how many attempts used the profile.'
	}),
	assistantStatus: defineMessage({
		id: 'administration.assistant.column.status',
		defaultMessage: 'Status',
		description: 'Column heading: Active or Retired.'
	}),
	assistantModelBy: defineMessage({
		id: 'administration.assistant.modelby',
		defaultMessage: '{model} · {provider}',
		description: 'A profile’s model and its provider, as "claude-opus-5-5 · anthropic".'
	}),
	assistantActive: defineMessage({
		id: 'administration.assistant.active',
		defaultMessage: 'Active',
		description: 'A profile exams can choose.'
	}),
	assistantRetired: defineMessage({
		id: 'administration.assistant.retired',
		defaultMessage: 'Retired',
		description: 'A profile new exams can no longer choose.'
	}),
	levelTutor: defineMessage({
		id: 'administration.assistant.level.tutor',
		defaultMessage: 'Tutor',
		description: 'Assistant level: explains, never touches the work.'
	}),
	levelReviewer: defineMessage({
		id: 'administration.assistant.level.reviewer',
		defaultMessage: 'Reviewer',
		description: 'Assistant level: comments on work.'
	}),
	levelPair: defineMessage({
		id: 'administration.assistant.level.pair',
		defaultMessage: 'Pair',
		description: 'Assistant level: proposes edits.'
	}),
	levelAgent: defineMessage({
		id: 'administration.assistant.level.agent',
		defaultMessage: 'Agent',
		description: 'Assistant level: runs commands and edits on request.'
	}),
	levelTutorDetail: defineMessage({
		id: 'administration.assistant.level.tutor.detail',
		defaultMessage: 'Tutor · explains, never sees the work',
		description: 'A profile’s highest level, in its panel.'
	}),
	levelReviewerDetail: defineMessage({
		id: 'administration.assistant.level.reviewer.detail',
		defaultMessage: 'Reviewer · comments on work, never edits it',
		description: 'A profile’s highest level, in its panel.'
	}),
	levelPairDetail: defineMessage({
		id: 'administration.assistant.level.pair.detail',
		defaultMessage: 'Pair · proposes edits the candidate accepts',
		description: 'A profile’s highest level, in its panel.'
	}),
	levelAgentDetail: defineMessage({
		id: 'administration.assistant.level.agent.detail',
		defaultMessage: 'Agent · runs commands and edits on request',
		description: 'A profile’s highest level, in its panel.'
	}),
	keepsSelfHosted: defineMessage({
		id: 'administration.assistant.keeps.selfhosted',
		defaultMessage: 'Self-hosted',
		description: 'What the provider keeps: the model is hosted by the institution.'
	}),
	keepsNothing: defineMessage({
		id: 'administration.assistant.keeps.nothing',
		defaultMessage: 'Nothing (zero retention)',
		description: 'What the provider keeps: zero retention.'
	}),
	keeps30Days: defineMessage({
		id: 'administration.assistant.keeps.thirtydays',
		defaultMessage: 'Up to 30 days',
		description: 'What the provider keeps: its standard 30-day retention.'
	}),
	keepsOther: defineMessage({
		id: 'administration.assistant.keeps.other',
		defaultMessage: 'Something else',
		description: 'What the provider keeps: something else, in the provider’s own terms.'
	}),
	keepsNothingChoice: defineMessage({
		id: 'administration.assistant.keeps.nothing.choice',
		defaultMessage: 'Nothing (zero retention)',
		description: 'A choice in the New profile dialog.'
	}),
	keepsSelfHostedChoice: defineMessage({
		id: 'administration.assistant.keeps.selfhosted.choice',
		defaultMessage: 'Runs on our servers (self-hosted)',
		description: 'A choice in the New profile dialog.'
	}),
	keeps30DaysChoice: defineMessage({
		id: 'administration.assistant.keeps.thirtydays.choice',
		defaultMessage: 'Up to 30 days (the provider’s standard)',
		description: 'A choice in the New profile dialog.'
	}),
	keepsOtherChoice: defineMessage({
		id: 'administration.assistant.keeps.other.choice',
		defaultMessage: 'Other terms',
		description: 'A choice in the New profile dialog.'
	}),
	assistantEmpty: defineMessage({
		id: 'administration.assistant.empty',
		defaultMessage: 'No assistant profiles yet',
		description: 'Shown when there is no assistant profile.'
	}),
	assistantEmptyText: defineMessage({
		id: 'administration.assistant.empty.text',
		defaultMessage:
			'Exams can’t offer the assistant until there’s a profile. A profile uses a model provider set up in the server’s configuration.',
		description: 'Under No assistant profiles yet.'
	}),
	assistantPanelNote: defineMessage({
		id: 'administration.assistant.panel.note',
		defaultMessage:
			'Fixed since it was saved on {date}. Exams published with it keep it, even after it’s retired.',
		description: 'A note in a profile’s panel.'
	}),
	assistantPanelProfile: defineMessage({
		id: 'administration.assistant.panel.profile',
		defaultMessage: 'Profile',
		description: 'A section of a profile’s panel.'
	}),
	assistantPanelKeeps: defineMessage({
		id: 'administration.assistant.panel.keeps',
		defaultMessage: 'Provider keeps',
		description: 'A row of a profile’s panel.'
	}),
	assistantPanelPersonal: defineMessage({
		id: 'administration.assistant.panel.personal',
		defaultMessage: 'Personal details',
		description: 'A row of a profile’s panel.'
	}),
	assistantPanelHidden: defineMessage({
		id: 'administration.assistant.panel.hidden',
		defaultMessage: 'Hidden before sending',
		description: 'Personal details are replaced before sending.'
	}),
	assistantPanelSent: defineMessage({
		id: 'administration.assistant.panel.sent',
		defaultMessage: 'Sent as written',
		description: 'Personal details are sent as the candidate wrote them.'
	}),
	assistantPanelLimits: defineMessage({
		id: 'administration.assistant.panel.limits',
		defaultMessage: 'Limits for one attempt',
		description: 'A section of a profile’s panel.'
	}),
	assistantPanelUsed: defineMessage({
		id: 'administration.assistant.panel.used',
		defaultMessage: 'Used so far',
		description: 'A section of a profile’s panel, from the attempts still kept.'
	}),
	assistantPanelUsedFailed: defineMessage({
		id: 'administration.assistant.panel.usedfailed',
		defaultMessage: 'Couldn’t read how it was used',
		description: 'When the usage of a profile couldn’t be read.'
	}),
	assistantTurns: defineMessage({
		id: 'administration.assistant.turns',
		defaultMessage: 'Turns',
		description: 'How many questions a candidate may ask.'
	}),
	assistantToolCalls: defineMessage({
		id: 'administration.assistant.toolcalls',
		defaultMessage: 'Tool calls',
		description: 'How many tools the assistant may use.'
	}),
	assistantCommands: defineMessage({
		id: 'administration.assistant.commands',
		defaultMessage: 'Commands',
		description: 'How many commands the assistant may run.'
	}),
	assistantCountTurns: defineMessage({
		id: 'administration.assistant.count.turns',
		defaultMessage: '{count} turns',
		description: 'A number of questions a candidate may ask, as a limit reads.'
	}),
	assistantCountTurnsOne: defineMessage({
		id: 'administration.assistant.count.turns.one',
		defaultMessage: '{count} turn',
		description: 'One of the questions a candidate may ask, as a limit reads.'
	}),
	assistantCountToolCalls: defineMessage({
		id: 'administration.assistant.count.toolcalls',
		defaultMessage: '{count} tool calls',
		description: 'A number of tool uses the assistant may make, as a limit reads.'
	}),
	assistantCountToolCallsOne: defineMessage({
		id: 'administration.assistant.count.toolcalls.one',
		defaultMessage: '{count} tool call',
		description: 'One of the tool uses the assistant may make, as a limit reads.'
	}),
	assistantCountTokens: defineMessage({
		id: 'administration.assistant.count.tokens',
		defaultMessage: '{count} tokens',
		description: 'A number of tokens the assistant may read or write, as a limit reads.'
	}),
	assistantCountTokensOne: defineMessage({
		id: 'administration.assistant.count.tokens.one',
		defaultMessage: '{count} token',
		description: 'One of the tokens the assistant may read or write, as a limit reads.'
	}),
	assistantCountCommands: defineMessage({
		id: 'administration.assistant.count.commands',
		defaultMessage: '{count} commands',
		description: 'A number of commands the assistant may run, as a limit reads.'
	}),
	assistantCountCommandsOne: defineMessage({
		id: 'administration.assistant.count.commands.one',
		defaultMessage: '{count} command',
		description: 'One of the commands the assistant may run, as a limit reads.'
	}),
	assistantCommandTime: defineMessage({
		id: 'administration.assistant.commandtime',
		defaultMessage: 'Command time',
		description: 'How long commands may run in all.'
	}),
	assistantTokens: defineMessage({
		id: 'administration.assistant.tokens',
		defaultMessage: 'Tokens',
		description: 'Tokens in and out.'
	}),
	assistantTokensInOut: defineMessage({
		id: 'administration.assistant.tokens.inout',
		defaultMessage: '{input} in · {output} out',
		description: 'Tokens, as "400,000 in · 60,000 out".'
	}),
	assistantCommandTimeValue: defineMessage({
		id: 'administration.assistant.commandtime.value',
		defaultMessage: '{total} in all · {each} each at most',
		description: 'Command time, as "10 min in all · 60 s each at most".'
	}),
	assistantRetire: defineMessage({
		id: 'administration.assistant.retire',
		defaultMessage: 'Retire',
		description: 'Row and panel action that retires a profile.'
	}),
	assistantRetireTitle: defineMessage({
		id: 'administration.assistant.retire.title',
		defaultMessage: 'Retire {name}?',
		description: 'Title of the confirmation that retires a profile.'
	}),
	assistantRetireBody: defineMessage({
		id: 'administration.assistant.retire.body',
		defaultMessage:
			'New exams can’t choose it. Published exams that use it keep it, and each review keeps its transcripts.',
		description: 'Body of the confirmation that retires a profile.'
	}),
	assistantRetireConfirm: defineMessage({
		id: 'administration.assistant.retire.confirm',
		defaultMessage: 'Retire profile',
		description: 'Confirms retiring a profile.'
	}),
	assistantUsedBy: defineMessage({
		id: 'administration.assistant.usedby',
		defaultMessage: 'Used by',
		description: 'A fact in the retire confirmation.'
	}),
	assistantUsedByValue: defineMessage({
		id: 'administration.assistant.usedby.value',
		defaultMessage: '{count} attempts',
		description: 'How many attempts used a profile.'
	}),
	assistantUsedByValueOne: defineMessage({
		id: 'administration.assistant.usedby.value.one',
		defaultMessage: '1 attempt',
		description: 'One attempt used the profile.'
	}),
	assistantSaved: defineMessage({
		id: 'administration.assistant.saved',
		defaultMessage: 'Saved',
		description: 'A fact: when the profile was saved.'
	}),
	assistantRetiredToast: defineMessage({
		id: 'administration.assistant.retired.toast',
		defaultMessage: '{name} retired',
		description: 'Toast after retiring a profile.'
	}),
	assistantCreatedToast: defineMessage({
		id: 'administration.assistant.created.toast',
		defaultMessage: '{name} saved',
		description: 'Toast after saving a new profile.'
	}),
	assistantNewTitle: defineMessage({
		id: 'administration.assistant.new.title',
		defaultMessage: 'New assistant profile',
		description: 'Title of the New profile dialog.'
	}),
	assistantNewDescription: defineMessage({
		id: 'administration.assistant.new.description',
		defaultMessage:
			'Saved once and never edited. An exam chooses a profile in its Assistant rule, up to the level set here.',
		description: 'Under the New profile title.'
	}),
	assistantName: defineMessage({
		id: 'administration.assistant.field.name',
		defaultMessage: 'Name',
		description: 'Field: the profile’s name.'
	}),
	assistantProvider: defineMessage({
		id: 'administration.assistant.field.provider',
		defaultMessage: 'Provider',
		description: 'Field: the model provider, by its name in the server’s configuration.'
	}),
	assistantModel: defineMessage({
		id: 'administration.assistant.field.model',
		defaultMessage: 'Model',
		description: 'Field: the model identifier.'
	}),
	assistantLevelHint: defineMessage({
		id: 'administration.assistant.field.level.hint',
		defaultMessage:
			'Tutor explains, Reviewer comments on work, Pair proposes edits, Agent runs commands and edits on request.',
		description: 'Under the Highest level field.'
	}),
	assistantTokensIn: defineMessage({
		id: 'administration.assistant.field.tokensin',
		defaultMessage: 'Tokens in',
		description: 'Field: the most tokens sent to the model in one attempt.'
	}),
	assistantTokensOut: defineMessage({
		id: 'administration.assistant.field.tokensout',
		defaultMessage: 'Tokens out',
		description: 'Field: the most tokens the model may answer with in one attempt.'
	}),
	assistantCommandsHint: defineMessage({
		id: 'administration.assistant.field.commands.hint',
		defaultMessage: 'Commands count toward the attempt’s time limit too.',
		description: 'Under the commands fields.'
	}),
	assistantPseudonymize: defineMessage({
		id: 'administration.assistant.field.pseudonymize',
		defaultMessage: 'Hide personal details in what’s sent',
		description: 'Check: replace names in the work with placeholders.'
	}),
	assistantPseudonymizeHint: defineMessage({
		id: 'administration.assistant.field.pseudonymize.hint',
		defaultMessage:
			'Names in the work are replaced with placeholders. Who the candidate is is never sent.',
		description: 'Under the hide personal details check.'
	}),
	assistantFootnote: defineMessage({
		id: 'administration.assistant.footnote',
		defaultMessage: 'Fixed once saved',
		description: 'Beside the dialog’s buttons.'
	}),
	assistantSave: defineMessage({
		id: 'administration.assistant.save',
		defaultMessage: 'Save profile',
		description: 'Saves a new profile.'
	}),
	assistantProvidersLoading: defineMessage({
		id: 'administration.assistant.providers.loading',
		defaultMessage: 'Loading providers…',
		description: 'The Provider field while the configured providers load.'
	}),
	assistantProvidersFailed: defineMessage({
		id: 'administration.assistant.providers.failed',
		defaultMessage: 'The providers couldn’t be loaded.',
		description: 'Under Provider when the providers failed to load.'
	}),
	assistantProvidersNone: defineMessage({
		id: 'administration.assistant.providers.none',
		defaultMessage: 'No providers set up',
		description: 'The Provider field when the server has no provider configured.'
	}),
	assistantProvidersNoneHint: defineMessage({
		id: 'administration.assistant.providers.none.hint',
		defaultMessage: 'Set one up in Server settings first.',
		description: 'Under Provider when none is configured.'
	}),
	assistantProvidersOpenSettings: defineMessage({
		id: 'administration.assistant.providers.open.settings',
		defaultMessage: 'Open Assistant settings',
		description: 'Opens Server settings at Assistant, where providers are set up.'
	}),
	assistantModelWaiting: defineMessage({
		id: 'administration.assistant.model.waiting',
		defaultMessage: 'Choose a provider first',
		description: 'The Model field until a provider is chosen.'
	}),
	assistantModelLoading: defineMessage({
		id: 'administration.assistant.model.loading',
		defaultMessage: 'Loading models…',
		description: 'The Model field while the provider’s models load.'
	}),
	assistantModelFind: defineMessage({
		id: 'administration.assistant.model.find',
		defaultMessage: 'Find a model',
		description: 'The find field over a provider’s models.'
	}),
	assistantModelUnreachable: defineMessage({
		id: 'administration.assistant.model.unreachable',
		defaultMessage: '{provider} can’t be reached, so its models can’t be listed.',
		description: 'Under Model when the provider didn’t answer.'
	}),
	assistantModelFailed: defineMessage({
		id: 'administration.assistant.model.failed',
		defaultMessage: 'The models couldn’t be loaded.',
		description: 'Under Model when its list failed to load for another reason.'
	}),
	assistantProviderGone: defineMessage({
		id: 'administration.assistant.provider.gone',
		defaultMessage: '{provider} is no longer set up. Choose another provider.',
		description: 'Under Provider when the chosen provider was removed from the server.'
	}),
	assistantModelsNone: defineMessage({
		id: 'administration.assistant.models.none',
		defaultMessage: '{provider} lists no models.',
		description: 'In the model list when the provider lists none.'
	}),
	assistantModelNoMatch: defineMessage({
		id: 'administration.assistant.model.no.match',
		defaultMessage: 'No model matches “{text}”.',
		description: 'In the model list when nothing matches what was typed.'
	}),
	assistantNameInvalid: defineMessage({
		id: 'administration.assistant.name.invalid',
		defaultMessage: 'Start with a letter.',
		description: 'When a profile’s name gives no usable short name.'
	}),
	numberRange: defineMessage({
		id: 'administration.number.range',
		defaultMessage: 'A whole number from {min} to {max}.',
		description: 'When a number field is out of range.'
	}),
	environmentsTitle: defineMessage({
		id: 'administration.environments.title',
		defaultMessage: 'Code environments',
		description: 'Heading of the page of code environments.'
	}),
	environmentsDescription: defineMessage({
		id: 'administration.environments.description',
		defaultMessage:
			'Where candidates’ code runs during an exam: the image, its resources and its network. An environment is fixed once saved: to change one, add a new one and retire the old.',
		description: 'Under the Code environments heading.'
	}),
	environmentsNew: defineMessage({
		id: 'administration.environments.new',
		defaultMessage: 'New environment',
		description: 'Button that adds a code environment.'
	}),
	environmentsTable: defineMessage({
		id: 'administration.environments.table',
		defaultMessage: 'Code environments',
		description: 'Accessible name of the table of code environments.'
	}),
	environmentsNote: defineMessage({
		id: 'administration.environments.note',
		defaultMessage:
			'Published exams keep the environment they named, even after it’s retired. None: no network at all. Allowlist: only what the execution host’s allowlist lets through.',
		description: 'Under the table of code environments.'
	}),
	environmentColumn: defineMessage({
		id: 'administration.environments.column.environment',
		defaultMessage: 'Environment',
		description: 'Column heading: the environment’s name and image.'
	}),
	environmentResources: defineMessage({
		id: 'administration.environments.column.resources',
		defaultMessage: 'Resources for each candidate',
		description: 'Column heading: CPU, memory and disk.'
	}),
	environmentNetwork: defineMessage({
		id: 'administration.environments.column.network',
		defaultMessage: 'Network',
		description: 'Column heading: None or Allowlist.'
	}),
	environmentTerminals: defineMessage({
		id: 'administration.environments.column.terminals',
		defaultMessage: 'Terminals',
		description: 'Column heading: the most terminals one attempt may open.'
	}),
	networkNone: defineMessage({
		id: 'administration.environments.network.none',
		defaultMessage: 'None',
		description: 'No network at all.'
	}),
	networkAllowlist: defineMessage({
		id: 'administration.environments.network.allowlist',
		defaultMessage: 'Allowlist',
		description: 'Only the hosts the execution servers allow.'
	}),
	environmentResourcesValue: defineMessage({
		id: 'administration.environments.resources.value',
		defaultMessage: '{cpu} · {memory} · {disk} disk',
		description: 'Resources, as "2 CPUs · 4 GiB · 10 GiB disk".'
	}),
	cpuCount: defineMessage({
		id: 'administration.environments.cpu',
		defaultMessage: '{count} CPUs',
		description: 'CPUs, as "2 CPUs".'
	}),
	cpuCountOne: defineMessage({
		id: 'administration.environments.cpu.one',
		defaultMessage: '1 CPU',
		description: 'One CPU.'
	}),
	cpuFraction: defineMessage({
		id: 'administration.environments.cpu.fraction',
		defaultMessage: '{count} CPU',
		description: 'Part of a CPU, as "0.5 CPU".'
	}),
	gigabytes: defineMessage({
		id: 'administration.environments.gb',
		defaultMessage: '{count} GiB',
		description: 'A size in gibibytes.'
	}),
	megabytes: defineMessage({
		id: 'administration.environments.mb',
		defaultMessage: '{count} MiB',
		description: 'A size in mebibytes.'
	}),
	environmentsEmpty: defineMessage({
		id: 'administration.environments.empty',
		defaultMessage: 'No code environments yet',
		description: 'Shown when there is no code environment.'
	}),
	environmentsEmptyText: defineMessage({
		id: 'administration.environments.empty.text',
		defaultMessage:
			'Exams can’t let candidates run code until there’s an environment. It runs on the execution hosts set up in Settings › Execution.',
		description: 'Under No code environments yet.'
	}),
	environmentRetireTitle: defineMessage({
		id: 'administration.environments.retire.title',
		defaultMessage: 'Retire {name}?',
		description: 'Title of the confirmation that retires an environment.'
	}),
	environmentRetireBody: defineMessage({
		id: 'administration.environments.retire.body',
		defaultMessage:
			'New exam versions can’t choose it. Versions already published keep running in it.',
		description: 'Body of the confirmation that retires an environment.'
	}),
	environmentRetireConfirm: defineMessage({
		id: 'administration.environments.retire.confirm',
		defaultMessage: 'Retire environment',
		description: 'Confirms retiring an environment.'
	}),
	environmentRetiredToast: defineMessage({
		id: 'administration.environments.retired.toast',
		defaultMessage: '{name} retired',
		description: 'Toast after retiring an environment.'
	}),
	environmentCreatedToast: defineMessage({
		id: 'administration.environments.created.toast',
		defaultMessage: '{name} saved',
		description: 'Toast after saving a new environment.'
	}),
	environmentNewTitle: defineMessage({
		id: 'administration.environments.new.title',
		defaultMessage: 'New code environment',
		description: 'Title of the New environment dialog.'
	}),
	environmentNewDescription: defineMessage({
		id: 'administration.environments.new.description',
		defaultMessage:
			'Saved once and never edited. An exam chooses an environment in its Running code rule.',
		description: 'Under the New environment title.'
	}),
	environmentName: defineMessage({
		id: 'administration.environments.field.name',
		defaultMessage: 'Name',
		description: 'Field: the environment’s name.'
	}),
	environmentNameHint: defineMessage({
		id: 'administration.environments.field.name.hint',
		defaultMessage: 'Lowercase letters, digits and hyphens, such as node22-postgres.',
		description: 'Under the Name field.'
	}),
	environmentImageFind: defineMessage({
		id: 'administration.environments.image.find',
		defaultMessage: 'Find an image',
		description: 'The find field over the images the execution hosts have.'
	}),
	environmentImageLoading: defineMessage({
		id: 'administration.environments.image.loading',
		defaultMessage: 'Loading images…',
		description: 'The Image field while the execution hosts are read.'
	}),
	environmentImageFailed: defineMessage({
		id: 'administration.environments.image.failed',
		defaultMessage: 'The images couldn’t be loaded.',
		description: 'Under Image when the execution hosts couldn’t be read.'
	}),
	environmentImagesNone: defineMessage({
		id: 'administration.environments.images.none',
		defaultMessage: 'No images listed',
		description: 'The Image field when no host lists an image.'
	}),
	environmentImagesNoneHint: defineMessage({
		id: 'administration.environments.images.none.hint',
		defaultMessage: 'No execution host lists an image yet. Check Execution hosts.',
		description: 'Under Image when no host lists an image.'
	}),
	environmentImageNoMatch: defineMessage({
		id: 'administration.environments.image.no.match',
		defaultMessage: 'No image matches “{text}”.',
		description: 'In the image list when nothing matches what was typed.'
	}),
	environmentImageEveryHost: defineMessage({
		id: 'administration.environments.image.every.host',
		defaultMessage: 'Every host',
		description: 'Beside an image every usable host has.'
	}),
	environmentImageSomeHosts: defineMessage({
		id: 'administration.environments.image.some.hosts',
		defaultMessage: '{count} of {total} hosts',
		description: 'Beside an image only some usable hosts have.'
	}),
	environmentImageNoHost: defineMessage({
		id: 'administration.environments.image.no.host',
		defaultMessage: 'No usable host',
		description: 'Beside an image no usable host has; it can’t be chosen.'
	}),
	environmentImageOnEvery: defineMessage({
		id: 'administration.environments.image.on.every',
		defaultMessage: 'On every host.',
		description: 'Under Image once an image every usable host has is chosen.'
	}),
	environmentImageOnSome: defineMessage({
		id: 'administration.environments.image.on.some',
		defaultMessage: 'On {count} of {total} hosts. Attempts run only on those.',
		description: 'Under Image once an image only some hosts have is chosen.'
	}),
	environmentImage: defineMessage({
		id: 'administration.environments.field.image',
		defaultMessage: 'Image',
		description: 'Field: the execution image, by the name the hosts offer.'
	}),
	environmentCpu: defineMessage({
		id: 'administration.environments.field.cpu',
		defaultMessage: 'CPU',
		description: 'Field: CPUs for each candidate.'
	}),
	environmentMemory: defineMessage({
		id: 'administration.environments.field.memory',
		defaultMessage: 'Memory',
		description: 'Field: memory for each candidate.'
	}),
	environmentDisk: defineMessage({
		id: 'administration.environments.field.disk',
		defaultMessage: 'Disk',
		description: 'Field: disk for each candidate.'
	}),
	environmentTerminalsField: defineMessage({
		id: 'administration.environments.field.terminals',
		defaultMessage: 'Terminals',
		description: 'Field: the most terminals one attempt may open.'
	}),
	environmentNetworkHint: defineMessage({
		id: 'administration.environments.field.network.hint',
		defaultMessage:
			'Allowlist reaches only the hosts the execution servers allow, such as a package mirror.',
		description: 'Under the Network field.'
	}),
	environmentIdle: defineMessage({
		id: 'administration.environments.field.idle',
		defaultMessage: 'Kept ready while idle',
		description: 'Field: how long an idle environment stays ready.'
	}),
	environmentIdleHint: defineMessage({
		id: 'administration.environments.field.idle.hint',
		defaultMessage:
			'After this, an idle environment is put to disk and wakes when the candidate comes back.',
		description: 'Under the idle field.'
	}),
	minutes: defineMessage({
		id: 'administration.environments.minutes',
		defaultMessage: '{count} minutes',
		description: 'A number of minutes.'
	}),
	hours: defineMessage({
		id: 'administration.environments.hours',
		defaultMessage: '{count} hours',
		description: 'A number of hours.'
	}),
	hoursOne: defineMessage({
		id: 'administration.environments.hours.one',
		defaultMessage: '1 hour',
		description: 'One hour.'
	}),
	environmentSave: defineMessage({
		id: 'administration.environments.save',
		defaultMessage: 'Save environment',
		description: 'Saves a new environment.'
	}),
	environmentNameInvalid: defineMessage({
		id: 'administration.environments.name.invalid',
		defaultMessage: 'Start with a lowercase letter; then lowercase letters, digits or hyphens.',
		description: 'When an environment name isn’t in the server’s form.'
	}),
	assistantNameModel: defineMessage({
		id: 'administration.assistant.name.model',
		defaultMessage: '{name} · {model}',
		description: 'Under a profile’s name: its identifier and model, as in "tutor-reviewer · claude-sonnet-5-5".'
	}),
	assistantRetiredOn: defineMessage({
		id: 'administration.assistant.retired.on',
		defaultMessage: 'Retired {date}',
		description: 'A retired profile’s status, with when it was retired.'
	}),
	assistantShowRetired: defineMessage({
		id: 'administration.assistant.show.retired',
		defaultMessage: 'Show retired',
		description: 'Shows retired profiles or environments in the list.'
	}),
	assistantHideRetired: defineMessage({
		id: 'administration.assistant.hide.retired',
		defaultMessage: 'Hide retired',
		description: 'Hides retired profiles or environments from the list.'
	})
});
