export type AnalyticsTab =
	| 'overview'
	| 'activity'
	| 'growth'
	| 'engagement'
	| 'leaderboards'
	| 'audience';

export interface StatMetricSpec {
	readonly label: string;
	readonly valueKey?:
		| 'members'
		| 'online'
		| 'offline'
		| 'activationRate'
		| 'boosts'
		| 'boostTier'
		| 'verification'
		| 'staffCount'
		| 'peakOnline'
		| 'netGrowth'
		| 'textChannels'
		| 'voiceChannels'
		| 'announcementChannels'
		| 'roleCount'
		| 'inviteCount'
		| 'eventCount'
		| 'bans'
		| 'kicks'
		| 'timeouts'
		| 'totalTickets'
		| 'openTickets'
		| 'closedTickets'
		| 'pendingApps'
		| 'approvedApps';
	readonly noteKey?: 'onlineNote';
	readonly defaultValue?: string;
	readonly defaultNote?: string;
}

export interface AnalyticsPanelSpec {
	readonly id: string;
	readonly title: string;
	readonly width: 'full' | 'half';
	readonly kind: 'stats' | 'chart' | 'donut' | 'heatmap' | 'rank';
	readonly meta?: string;
	readonly metrics?: readonly StatMetricSpec[];
	readonly series?: readonly string[];
	readonly modes?: readonly string[];
	readonly views?: readonly string[];
	readonly emptyText?: string;
}

export const ANALYTICS_TABS: readonly { readonly id: AnalyticsTab; readonly label: string }[] = [
	{ id: 'overview', label: 'Overview' },
	{ id: 'activity', label: 'Activity' },
	{ id: 'growth', label: 'Growth' },
	{ id: 'engagement', label: 'Engagement' },
	{ id: 'leaderboards', label: 'Leaderboards' },
	{ id: 'audience', label: 'Audience' }
];

export const ANALYTICS_PANELS: Record<AnalyticsTab, readonly AnalyticsPanelSpec[]> = {
	overview: [
		{
			id: 'overview-stats',
			title: 'Key metrics',
			width: 'full',
			kind: 'stats',
			meta: 'Live server snapshot',
			metrics: [
				{ label: 'Visitors', defaultValue: '0' },
				{ label: 'Communicators', defaultValue: '0' },
				{ label: 'New members', valueKey: 'netGrowth' },
				{ label: 'Week 1 retention', defaultValue: '—', defaultNote: 'New members who came back' },
				{ label: 'Messages sent', defaultValue: '0' },
				{ label: 'Voice minutes', defaultValue: '0' },
				{ label: 'Members', valueKey: 'members', noteKey: 'onlineNote' },
				{ label: 'Servers following', valueKey: 'announcementChannels', defaultNote: 'Announcement channels' }
			]
		},
		{
			id: 'engagement-keywords',
			title: 'Trending keywords',
			width: 'full',
			kind: 'rank',
			views: ['Pie', 'Bars', 'List'],
			modes: ['Most used', 'Rising', 'Falling'],
			emptyText: 'Keywords will appear as members chat'
		},
		{
			id: 'overview-membership',
			title: 'Membership over time',
			width: 'full',
			kind: 'chart',
			series: ['Members'],
			emptyText: 'Membership history will appear once tracked over time'
		},
		{
			id: 'overview-records',
			title: 'Records',
			width: 'full',
			kind: 'stats',
			emptyText: 'Records appear once activity has been tracked'
		},
		{
			id: 'overview-joins',
			title: 'New members',
			width: 'half',
			kind: 'chart',
			series: ['Vanity URL', 'Invite', 'Discovery (estimated)', 'Other'],
			emptyText: 'No join source data recorded yet'
		},
		{
			id: 'overview-messages',
			title: 'Messages',
			width: 'half',
			kind: 'chart',
			series: ['Messages sent'],
			emptyText: 'No message activity recorded yet'
		}
	],
	activity: [
		{
			id: 'activity-stats',
			title: 'Hourly averages',
			width: 'full',
			kind: 'stats',
			metrics: [
				{ label: 'Members', valueKey: 'members' },
				{ label: 'Peak online', valueKey: 'peakOnline' },
				{ label: 'Messages per hour', defaultValue: '0' },
				{ label: 'Active text channels', valueKey: 'textChannels' },
				{ label: 'Voice minutes per hour', defaultValue: '0' },
				{ label: 'Voice joins per hour', defaultValue: '0' },
				{ label: 'Voice users per hour', defaultValue: '0' },
				{ label: 'Active voice channels', valueKey: 'voiceChannels' }
			]
		},
		{
			id: 'activity-heatmap',
			title: 'Activity heatmap',
			width: 'full',
			kind: 'heatmap',
			modes: ['Online', 'Messages', 'Text channels', 'Voice users', 'Voice channels'],
			emptyText: 'Needs hourly history to render the 7×24 activity heatmap'
		},
		{
			id: 'activity-best-times',
			title: 'Optimal times for announcements',
			width: 'full',
			kind: 'rank',
			views: ['Bars', 'Line'],
			modes: ['Online', 'Messages'],
			emptyText: 'Needs at least a week of hourly history'
		},
		{
			id: 'activity-forecast',
			title: 'Next 24 hours',
			width: 'full',
			kind: 'chart',
			series: ['Messages', 'Online'],
			emptyText: 'Needs at least a week of hourly history'
		},
		{
			id: 'activity-off-peak',
			title: 'Late nights and weekends',
			width: 'half',
			kind: 'stats',
			meta: 'In your local time',
			metrics: [
				{ label: 'Late-night messages', defaultValue: '0%' },
				{ label: 'Weekend messages', defaultValue: '0%' },
				{ label: 'Late-night voice', defaultValue: '0%' },
				{ label: 'Weekend voice', defaultValue: '0%' }
			]
		},
		{
			id: 'activity-party',
			title: 'Voice party size',
			width: 'half',
			kind: 'stats',
			metrics: [
				{ label: 'Average party', defaultValue: '0' },
				{ label: 'Alone time', defaultValue: '0%' },
				{ label: 'Minutes alone', defaultValue: '0' },
				{ label: 'Minutes in use', defaultValue: '0' }
			]
		},
		{
			id: 'activity-when-messages',
			title: 'When messages are sent',
			width: 'half',
			kind: 'donut',
			emptyText: 'No message timestamps recorded yet'
		},
		{
			id: 'activity-when-voice',
			title: 'When voice channels are used',
			width: 'half',
			kind: 'donut',
			emptyText: 'No voice activity recorded yet'
		},
		{
			id: 'activity-status',
			title: 'Online status over time',
			width: 'full',
			kind: 'chart',
			series: ['Online'],
			emptyText: 'Online status history will appear once tracked'
		},
		{
			id: 'activity-messages',
			title: 'Messages per hour',
			width: 'half',
			kind: 'chart',
			series: ['Messages', 'Per communicator'],
			emptyText: 'No hourly message data recorded yet'
		},
		{
			id: 'activity-text-channels',
			title: 'Active text channels per hour',
			width: 'half',
			kind: 'chart',
			series: ['Active channels'],
			emptyText: 'No text channel data recorded yet'
		},
		{
			id: 'activity-voice-sessions',
			title: 'Voice sessions',
			width: 'full',
			kind: 'stats',
			metrics: [
				{ label: 'Typical session', defaultValue: '0m' },
				{ label: 'Sessions', defaultValue: '0' },
				{ label: 'Most users at once', defaultValue: '0' },
				{ label: 'Busiest channel peak', defaultValue: '0' },
				{ label: 'New to voice', defaultValue: '0' },
				{ label: 'Came back', defaultValue: '0' },
				{ label: 'Soundboard plays', defaultValue: '0' }
			]
		},
		{
			id: 'activity-voice',
			title: 'Voice channel usage per hour',
			width: 'half',
			kind: 'chart',
			series: ['Minutes', 'Joins'],
			emptyText: 'No voice usage recorded yet'
		},
		{
			id: 'activity-voice-presence',
			title: 'Voice channel users per hour',
			width: 'half',
			kind: 'chart',
			series: ['Unique users', 'Active channels'],
			emptyText: 'No voice user data recorded yet'
		},
		{
			id: 'activity-party-sizes',
			title: 'Time by party size',
			width: 'half',
			kind: 'donut',
			emptyText: 'Recorded from now on'
		},
		{
			id: 'activity-session-lengths',
			title: 'Voice session length',
			width: 'half',
			kind: 'donut',
			emptyText: 'No voice sessions recorded yet'
		},
		{
			id: 'activity-voice-peak',
			title: 'Most users in voice at once',
			width: 'half',
			kind: 'chart',
			series: ['Peak users'],
			emptyText: 'No voice peaks recorded yet'
		},
		{
			id: 'activity-first-voice',
			title: 'New voice channel users',
			width: 'half',
			kind: 'chart',
			series: ['First-time users'],
			emptyText: 'No first-time voice users recorded yet'
		},
		{
			id: 'activity-member-flow',
			title: 'Joins and leaves',
			width: 'half',
			kind: 'chart',
			series: ['Joins', 'Leaves'],
			emptyText: 'No join/leave flow recorded yet'
		},
		{
			id: 'activity-message-types',
			title: 'Message types',
			width: 'half',
			kind: 'donut',
			emptyText: 'No message types recorded yet'
		},
		{
			id: 'activity-members-online',
			title: 'Members and online members',
			width: 'half',
			kind: 'chart',
			series: ['Members', 'Online'],
			emptyText: 'No member history recorded yet'
		},
		{
			id: 'activity-voice-states',
			title: 'Voice states',
			width: 'half',
			kind: 'donut',
			emptyText: 'No voice state data recorded yet'
		},
		{
			id: 'activity-day-of-week',
			title: 'Busiest days',
			width: 'half',
			kind: 'chart',
			series: ['Messages', 'Voice minutes'],
			emptyText: 'No daily breakdown recorded yet'
		},
		{
			id: 'activity-soundboard',
			title: 'Soundboard plays',
			width: 'half',
			kind: 'chart',
			series: ['Plays'],
			emptyText: 'No soundboard plays recorded yet'
		}
	],
	growth: [
		{
			id: 'growth-stats',
			title: 'Growth',
			width: 'full',
			kind: 'stats',
			metrics: [
				{ label: 'New members', defaultValue: '0' },
				{ label: 'New communicators', defaultValue: '0' },
				{ label: 'Week 1 retention', defaultValue: '—' },
				{ label: 'All time joins', defaultValue: '0' },
				{ label: 'Time to first message', defaultValue: '—' },
				{ label: 'Posted within an hour', defaultValue: '0%' },
				{ label: 'Not posted yet', defaultValue: '0%' },
				{ label: 'Invites created', defaultValue: '0' }
			]
		},
		{
			id: 'growth-joins-by-source',
			title: 'New members',
			width: 'full',
			kind: 'chart',
			series: ['Vanity URL', 'Invite', 'Discovery (estimated)', 'Other', 'Bots and integrations'],
			emptyText: 'No join source data recorded yet'
		},
		{
			id: 'growth-stay',
			title: 'Membership duration',
			width: 'half',
			kind: 'donut',
			emptyText: 'No membership duration data recorded yet'
		},
		{
			id: 'growth-journey',
			title: 'Member journey',
			width: 'half',
			kind: 'stats',
			metrics: [
				{ label: 'Median stay', defaultValue: '—' },
				{ label: 'Left within a day', defaultValue: '0%' },
				{ label: 'Still here', defaultValue: '100%' },
				{ label: 'Welcomed in first hour', defaultValue: '0%' }
			]
		},
		{
			id: 'growth-retention-curve',
			title: 'New member retention',
			width: 'full',
			kind: 'chart',
			series: ['Members', 'Still posting'],
			emptyText: 'Needs members who joined at least two weeks ago'
		},
		{
			id: 'growth-active-members',
			title: 'Active members',
			width: 'full',
			kind: 'stats',
			metrics: [
				{ label: 'Active yesterday', defaultValue: '0' },
				{ label: 'Active this week', defaultValue: '0' },
				{ label: 'Active this month', defaultValue: '0' },
				{ label: 'Daily average', defaultValue: '0' },
				{ label: 'Stickiness', defaultValue: '0%' }
			]
		},
		{
			id: 'growth-activation',
			title: 'First-day new member activation',
			width: 'half',
			kind: 'chart',
			series: ['New members', 'Talked', 'Visited 3+ channels'],
			emptyText: 'No new member activation data yet'
		},
		{
			id: 'growth-retention',
			title: 'Next-week new member retention',
			width: 'half',
			kind: 'chart',
			series: ['New members', 'Week 1 retention'],
			emptyText: 'Retention can be measured once new members are two weeks old'
		},
		{
			id: 'growth-join-waves',
			title: 'Join spikes',
			width: 'half',
			kind: 'stats',
			metrics: [
				{ label: 'Normal pace', defaultValue: '0 / min' },
				{ label: 'Spikes', defaultValue: '0' },
				{ label: 'Busiest minute', defaultValue: '0' }
			]
		},
		{
			id: 'growth-rejoins',
			title: 'Rejoining members',
			width: 'half',
			kind: 'stats',
			metrics: [
				{ label: 'Rejoin rate', defaultValue: '0%' },
				{ label: 'Back within a week', defaultValue: '0%' }
			]
		},
		{
			id: 'growth-leavers',
			title: 'Server leaves over time',
			width: 'half',
			kind: 'chart',
			series: ['1 month+', '< 1 month'],
			emptyText: 'No leave history recorded yet'
		},
		{
			id: 'growth-concentration',
			title: 'Activity concentration',
			width: 'half',
			kind: 'stats',
			metrics: [
				{ label: 'Top 0.1% of members', defaultValue: '0%' },
				{ label: 'Top 1% of members', defaultValue: '0%' },
				{ label: 'Top 10% of members', defaultValue: '0%' },
				{ label: 'Members behind half', defaultValue: '0' }
			]
		},
		{
			id: 'growth-concentration-curve',
			title: 'Who sends messages',
			width: 'full',
			kind: 'chart',
			series: ['Top members', 'If everyone posted equally'],
			emptyText: 'No message distribution recorded yet'
		},
		{
			id: 'growth-screening',
			title: 'Membership screening',
			width: 'half',
			kind: 'stats',
			metrics: [
				{ label: 'Had to pass screening', defaultValue: '0' },
				{ label: 'Passed', defaultValue: '0' },
				{ label: 'Typical time', defaultValue: '—' }
			]
		},
		{
			id: 'growth-screening-time',
			title: 'Time to pass screening',
			width: 'half',
			kind: 'donut',
			emptyText: 'Recorded from now on'
		},
		{
			id: 'growth-membership',
			title: 'Total membership over time',
			width: 'half',
			kind: 'chart',
			series: ['Members'],
			emptyText: 'No membership history recorded yet'
		},
		{
			id: 'growth-stay-source',
			title: 'Membership by source',
			width: 'half',
			kind: 'rank',
			modes: ['Joins', 'Still here'],
			emptyText: 'No invite source data recorded yet'
		},
		{
			id: 'growth-first-message',
			title: 'Time to first message',
			width: 'half',
			kind: 'donut',
			emptyText: 'No first-message data recorded yet'
		},
		{
			id: 'growth-first-role-time',
			title: 'Time to first role',
			width: 'half',
			kind: 'donut',
			emptyText: 'Recorded from now on'
		},
		{
			id: 'growth-channels-per-member',
			title: 'Channels per member',
			width: 'half',
			kind: 'donut',
			emptyText: 'No channel spread recorded yet'
		},
		{
			id: 'growth-first-role',
			title: 'First role',
			width: 'half',
			kind: 'stats',
			metrics: [
				{ label: 'Given a role', defaultValue: '0%' },
				{ label: 'Typical time', defaultValue: '—' }
			]
		},
		{
			id: 'growth-streaks',
			title: 'Activity streaks',
			width: 'half',
			kind: 'donut',
			emptyText: 'No activity streaks recorded yet'
		},
		{
			id: 'growth-lurkers',
			title: 'Lurkers',
			width: 'half',
			kind: 'donut',
			emptyText: 'No lurker breakdown recorded yet'
		},
		{
			id: 'growth-join-spikes',
			title: 'Biggest join spikes',
			width: 'half',
			kind: 'rank',
			modes: ['Joins'],
			emptyText: 'No unusual join spikes in this range'
		},
		{
			id: 'growth-invites-created',
			title: 'Invites created',
			width: 'half',
			kind: 'chart',
			series: ['Invites'],
			emptyText: 'No invite creation data recorded yet'
		}
	],
	engagement: [
		{
			id: 'engagement-stats',
			title: 'Engagement',
			width: 'full',
			kind: 'stats',
			metrics: [
				{ label: 'Visitors', defaultValue: '0' },
				{ label: 'Communicators', defaultValue: '0' },
				{ label: 'Messages sent', defaultValue: '0' },
				{ label: 'Voice minutes', defaultValue: '0' },
				{ label: 'Threads created', defaultValue: '0' },
				{ label: 'Commands used', defaultValue: '0' },
				{ label: 'Events', defaultValue: '0' },
				{ label: 'Event attendees', defaultValue: '0' }
			]
		},
		{
			id: 'engagement-visitors',
			title: 'Member visits and communication',
			width: 'full',
			kind: 'chart',
			series: ['Visitors', 'Communicators'],
			emptyText: 'No visit and communication history recorded yet'
		},
		{
			id: 'engagement-messages',
			title: 'Message activity',
			width: 'half',
			kind: 'chart',
			series: ['Messages sent', 'Per communicator'],
			emptyText: 'No message activity recorded yet'
		},
		{
			id: 'engagement-voice',
			title: 'Voice activity',
			width: 'half',
			kind: 'chart',
			series: ['Speaking minutes'],
			emptyText: 'No voice activity recorded yet'
		},
		{
			id: 'engagement-messages-detail',
			title: 'Messages in detail',
			width: 'full',
			kind: 'stats',
			metrics: [
				{ label: 'Average length', defaultValue: '0' },
				{ label: 'Rapid-fire replies', defaultValue: '0%' },
				{ label: 'Messages per active minute', defaultValue: '0' },
				{ label: 'Pins', defaultValue: '0' },
				{ label: '@everyone and @here', defaultValue: '0' },
				{ label: 'Role pings', defaultValue: '0' },
				{ label: 'Member mentions', defaultValue: '0' }
			]
		},
		{
			id: 'engagement-message-length',
			title: 'Message length',
			width: 'half',
			kind: 'donut',
			emptyText: 'No message length data recorded yet'
		},
		{
			id: 'engagement-style',
			title: 'Message style',
			width: 'half',
			kind: 'donut',
			emptyText: 'Recorded from now on'
		},
		{
			id: 'engagement-language',
			title: 'Languages',
			width: 'half',
			kind: 'rank',
			modes: ['Messages'],
			emptyText: 'Recorded from now on'
		},
		{
			id: 'engagement-presence',
			title: 'Online status',
			width: 'half',
			kind: 'stats',
			metrics: [
				{ label: 'Online', valueKey: 'online' },
				{ label: 'Offline', valueKey: 'offline' }
			]
		},
		{
			id: 'engagement-responsiveness',
			title: 'Responsiveness',
			width: 'full',
			kind: 'stats',
			metrics: [
				{ label: 'First reaction', defaultValue: '—' },
				{ label: 'Reacted within 5 min', defaultValue: '0%' },
				{ label: 'First reply', defaultValue: '—' },
				{ label: 'Replied within 5 min', defaultValue: '0%' },
				{ label: 'Declining channels', defaultValue: '0' },
				{ label: 'Growing channels', defaultValue: '0' },
				{ label: 'Gone quiet', defaultValue: '0' }
			]
		},
		{
			id: 'engagement-replies',
			title: 'Replies and reply chains',
			width: 'full',
			kind: 'chart',
			series: ['Replies', 'Chained replies'],
			emptyText: 'No reply chains recorded yet'
		},
		{
			id: 'engagement-pace',
			title: 'Conversation pace',
			width: 'half',
			kind: 'chart',
			series: ['Rapid-fire'],
			emptyText: 'No conversation pace data recorded yet'
		},
		{
			id: 'engagement-conversations',
			title: 'Conversations',
			width: 'half',
			kind: 'stats',
			metrics: [
				{ label: 'Reply rate', defaultValue: '0%' },
				{ label: 'Reply chains', defaultValue: '0' },
				{ label: 'Active threads', defaultValue: '0' },
				{ label: 'Median thread life', defaultValue: '—' }
			]
		},
		{
			id: 'engagement-reply-time',
			title: 'Reply pace',
			width: 'half',
			kind: 'donut',
			emptyText: 'Recorded from now on'
		},
		{
			id: 'engagement-reaction-share',
			title: 'Reactions',
			width: 'half',
			kind: 'stats',
			meta: 'Reactions given within a day of the message',
			metrics: [{ label: 'Messages with a reaction', defaultValue: '0%' }]
		},
		{
			id: 'engagement-reaction-time',
			title: 'Reaction pace',
			width: 'half',
			kind: 'donut',
			emptyText: 'Recorded from now on'
		},
		{
			id: 'engagement-top-reacted',
			title: 'Most reacted messages',
			width: 'half',
			kind: 'rank',
			modes: ['Reactions'],
			emptyText: 'Recorded from now on'
		},
		{
			id: 'engagement-threads',
			title: 'Threads created',
			width: 'full',
			kind: 'chart',
			series: ['Threads'],
			emptyText: 'No threads recorded yet'
		},
		{
			id: 'engagement-threads-detail',
			title: 'Thread activity',
			width: 'half',
			kind: 'stats',
			metrics: [
				{ label: 'Messages in threads', defaultValue: '0' },
				{ label: 'Threads created', defaultValue: '0' }
			]
		},
		{
			id: 'engagement-forum',
			title: 'Forum posts',
			width: 'half',
			kind: 'stats',
			metrics: [
				{ label: 'New posts', defaultValue: '0' },
				{ label: 'Got a reply', defaultValue: '0%' },
				{ label: 'Typical first reply', defaultValue: '—' },
				{ label: 'Solved', defaultValue: '0%' }
			]
		},
		{
			id: 'engagement-forum-pace',
			title: 'Forum reply pace',
			width: 'half',
			kind: 'donut',
			emptyText: 'Recorded from now on'
		},
		{
			id: 'engagement-forums',
			title: 'Forums',
			width: 'half',
			kind: 'rank',
			modes: ['Posts'],
			emptyText: 'No forum activity recorded yet'
		},
		{
			id: 'engagement-question-pace',
			title: 'Answer pace',
			width: 'half',
			kind: 'donut',
			emptyText: 'Recorded from now on'
		},
		{
			id: 'engagement-questions',
			title: 'Questions',
			width: 'half',
			kind: 'stats',
			metrics: [
				{ label: 'Questions asked', defaultValue: '0' },
				{ label: 'Answered', defaultValue: '0%' },
				{ label: 'Typical answer time', defaultValue: '—' }
			]
		},
		{
			id: 'engagement-content-mix',
			title: 'Message content',
			width: 'half',
			kind: 'donut',
			emptyText: 'No content mix recorded yet'
		},
		{
			id: 'engagement-commands',
			title: 'Commands used',
			width: 'half',
			kind: 'chart',
			series: ['Commands'],
			emptyText: 'No command usage recorded yet'
		},
		{
			id: 'engagement-edits',
			title: 'Edited and deleted messages',
			width: 'half',
			kind: 'chart',
			series: ['Deleted', 'Edited'],
			emptyText: 'No edits or deletions recorded yet'
		},
		{
			id: 'engagement-delete-source',
			title: 'Who deleted messages',
			width: 'half',
			kind: 'donut',
			emptyText: 'No deletions recorded yet'
		},
		{
			id: 'moderation-stats',
			title: 'Moderation',
			width: 'half',
			kind: 'stats',
			meta: '0 actions',
			metrics: [
				{ label: 'Bans', valueKey: 'bans' },
				{ label: 'Kicks', valueKey: 'kicks' },
				{ label: 'Timeouts', valueKey: 'timeouts' },
				{ label: 'AutoMod triggers', defaultValue: '0' }
			]
		},
		{
			id: 'engagement-role-changes',
			title: 'Role changes',
			width: 'half',
			kind: 'chart',
			series: ['Role changes'],
			emptyText: 'No role changes recorded yet'
		},
		{
			id: 'engagement-moderation',
			title: 'Moderation actions',
			width: 'half',
			kind: 'chart',
			series: ['Bans', 'Kicks', 'Timeouts', 'AutoMod'],
			emptyText: 'No moderation actions recorded yet'
		},
		{
			id: 'engagement-automod-actions',
			title: 'AutoMod actions',
			width: 'half',
			kind: 'donut',
			emptyText: 'Recorded from now on'
		},
		{
			id: 'engagement-pings',
			title: 'Pings',
			width: 'half',
			kind: 'chart',
			series: ['@everyone', '@here', 'Roles'],
			emptyText: 'No pings recorded yet'
		},
		{
			id: 'engagement-pins',
			title: 'Pins',
			width: 'half',
			kind: 'chart',
			series: ['Pinned', 'Unpinned'],
			emptyText: 'No pins recorded yet'
		},
		{
			id: 'engagement-boosts',
			title: 'Server boosts',
			width: 'half',
			kind: 'stats',
			metrics: [
				{ label: 'Boosts', valueKey: 'boosts' },
				{ label: 'Boost Tier', valueKey: 'boostTier' }
			]
		},
		{
			id: 'engagement-boosters',
			title: 'Boosters',
			width: 'half',
			kind: 'stats',
			metrics: [
				{ label: 'Boosts', valueKey: 'boosts' },
				{ label: 'New boosters', defaultValue: '0' },
				{ label: 'Boosts ended', defaultValue: '0' }
			]
		}
	],
	leaderboards: [
		{
			id: 'leaders-text-channels',
			title: 'Text channels',
			width: 'half',
			kind: 'rank',
			modes: ['Messages', 'Per hour', 'Members'],
			emptyText: 'No text channel activity recorded yet'
		},
		{
			id: 'leaders-sources',
			title: 'Authors',
			width: 'half',
			kind: 'rank',
			modes: ['Humans', 'Bots', 'Webhooks', 'Automated'],
			emptyText: 'Bot and webhook splits are recorded from now on'
		},
		{
			id: 'leaders-content',
			title: 'Content types',
			width: 'half',
			kind: 'donut',
			emptyText: 'No content types recorded yet'
		},
		{
			id: 'leaders-health',
			title: 'Channel health',
			width: 'half',
			kind: 'rank',
			modes: ['Declining', 'Growing', 'Gone quiet'],
			emptyText: 'No channels changed much compared with the previous period'
		},
		{
			id: 'leaders-emojis',
			title: 'Reactions',
			width: 'half',
			kind: 'chart',
			series: ['Uses'],
			emptyText: 'No emoji reactions recorded yet'
		},
		{
			id: 'leaders-dead-emoji',
			title: 'Unused emoji',
			width: 'half',
			kind: 'rank',
			emptyText: 'No unused custom emoji tracked yet'
		},
		{
			id: 'leaders-voice-channels',
			title: 'Voice channels',
			width: 'half',
			kind: 'rank',
			modes: ['Minutes', 'Per hour', 'Joins', 'Peak users'],
			emptyText: 'No voice channel activity recorded yet'
		},
		{
			id: 'leaders-sounds',
			title: 'Soundboard',
			width: 'half',
			kind: 'rank',
			modes: ['Plays'],
			emptyText: 'No soundboard plays recorded yet'
		},
		{
			id: 'leaders-commands',
			title: 'Slash commands',
			width: 'half',
			kind: 'rank',
			modes: ['Uses'],
			emptyText: 'No slash commands recorded yet'
		},
		{
			id: 'leaders-threads',
			title: 'Busiest threads',
			width: 'half',
			kind: 'rank',
			modes: ['Messages', 'Active'],
			emptyText: 'No threads recorded yet'
		},
		{
			id: 'leaders-invites',
			title: 'Invite links',
			width: 'half',
			kind: 'rank',
			modes: ['Joins'],
			emptyText: 'No invite link usage recorded yet'
		},
		{
			id: 'leaders-inviters',
			title: 'Invite creators',
			width: 'half',
			kind: 'rank',
			modes: ['Invites'],
			emptyText: 'No invite creators recorded yet'
		},
		{
			id: 'leaders-members-messages',
			title: 'Most active members',
			width: 'half',
			kind: 'rank',
			modes: ['Messages', 'Per hour', 'Channels'],
			emptyText: 'No member message activity recorded yet'
		},
		{
			id: 'leaders-members-voice',
			title: 'Most active in voice',
			width: 'half',
			kind: 'rank',
			modes: ['Minutes', 'Per hour', 'Joins'],
			emptyText: 'No member voice activity recorded yet'
		},
		{
			id: 'leaders-edit-channels',
			title: 'Edits and deletions',
			width: 'half',
			kind: 'rank',
			modes: ['Edited', 'Deleted'],
			emptyText: 'No edits or deletions recorded yet'
		},
		{
			id: 'leaders-roles',
			title: 'Role changes',
			width: 'half',
			kind: 'rank',
			modes: ['Added', 'Removed'],
			emptyText: 'No role changes recorded yet'
		},
		{
			id: 'leaders-domains',
			title: 'Shared links',
			width: 'half',
			kind: 'rank',
			modes: ['Links'],
			emptyText: 'No shared domains recorded yet'
		},
		{
			id: 'leaders-stickers',
			title: 'Stickers',
			width: 'half',
			kind: 'rank',
			modes: ['Uses'],
			emptyText: 'No stickers recorded yet'
		},
		{
			id: 'leaders-role-pings',
			title: 'Role pings',
			width: 'half',
			kind: 'rank',
			modes: ['Pings'],
			emptyText: 'No role pings recorded yet'
		},
		{
			id: 'leaders-pin-channels',
			title: 'Pins by channel',
			width: 'half',
			kind: 'rank',
			modes: ['Pins'],
			emptyText: 'No pins recorded yet'
		},
		{
			id: 'leaders-events',
			title: 'Scheduled events',
			width: 'full',
			kind: 'rank',
			modes: ['Attendees', 'Interested', 'Follow-through'],
			emptyText: 'No scheduled events in this range yet'
		}
	],
	audience: [
		{
			id: 'audience-server-tenure',
			title: 'Server member for',
			width: 'half',
			kind: 'donut',
			emptyText: 'Server tenure breakdown requires bot member sync'
		},
		{
			id: 'audience-discord-tenure',
			title: 'Discord account age',
			width: 'half',
			kind: 'donut',
			emptyText: 'Account age breakdown requires bot member sync'
		},
		{
			id: 'audience-member-activity-by-day',
			title: 'Daily active members',
			width: 'full',
			kind: 'chart',
			series: ['Active members', 'Voice users'],
			emptyText: 'Daily active member history will appear once tracked'
		},
		{
			id: 'audience-humans-bots',
			title: 'Members and bots',
			width: 'half',
			kind: 'donut',
			emptyText: 'Member vs bot breakdown requires bot member sync'
		},
		{
			id: 'audience-status',
			title: 'Online status',
			width: 'half',
			kind: 'stats',
			metrics: [
				{ label: 'Online', valueKey: 'online' },
				{ label: 'Offline', valueKey: 'offline' },
				{ label: 'Active ratio', valueKey: 'activationRate' },
				{ label: 'Verification', valueKey: 'verification' }
			]
		}
	]
};
