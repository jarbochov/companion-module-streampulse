const { obsConnectionStatus, communityInsightsStatus } = require('./api')
const { speakerVariablePrefix, speakerFieldValue, speakerFieldVisible } = require('./speakers')
const { setPrefix, setShape, entryLabel } = require('./variable-sets')

const SPEAKER_VARS = {
	name: ['name', 'Name'],
	handle: ['handle', 'Handle'],
	pronouns: ['pronouns', 'Pronouns'],
	avatar: ['avatarSrc', 'Avatar URL or media path'],
	location: ['callIn.location', 'Call-in location'],
	call_in_status: ['callIn.statusText', 'Call-in status label'],
}
const SPEAKER_VISIBILITY_VARS = {
	show_avatar: ['showAvatar', 'Avatar visible'],
	show_handle: ['showHandle', 'Handle visible'],
	show_pronouns: ['showPronouns', 'Pronouns visible'],
	call_in: ['callIn.enabled', 'Call-in mode enabled'],
	show_location: ['callIn.showLocation', 'Call-in location visible'],
}

const slug = (id) =>
	String(id)
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '_')
		.replace(/^_+|_+$/g, '')

const STATIC_VARS = {
	streampulse_online: 'StreamPulse server reachable (yes / no)',
	streampulse_uptime: 'StreamPulse server uptime (H:MM:SS)',
	streampulse_started: 'StreamPulse server start time (ISO)',
	session_phase: 'Session phase (waiting / active / ended)',
	live: 'Twitch live (yes / no)',
	viewers: 'Current viewers',
	viewers_peak: 'Peak viewers',
	stream_title: 'Stream title',
	stream_category: 'Stream category',
	track: 'Music track',
	artist: 'Music artist',
	album: 'Music album',
	music_state: 'Music state',
	alerts_pending: 'Alerts waiting in queue',
	alerts_paused: 'Alert queue paused (yes / no)',
	alerts_muted: 'Alert display muted (yes / no)',
	ssn_connected: 'SocialStream connected (yes / no)',
	community_insights_status: 'Community insights (off / scanning / ready / error / unavailable)',
	twitch_connected: 'Twitch connected (yes / no)',
	obs_connected: 'OBS WebSocket connected (yes / no)',
	obs_connecting: 'OBS WebSocket connecting (yes / no)',
	obs_status: 'OBS connection (connected / connecting / disconnected / disabled / error / unavailable)',
	obs_scene_sync: 'OBS Scene Sync enabled (yes / no)',
	obs_scene: 'OBS current program scene',
	obs_last_error: 'OBS most recent connection error',
	obs_active_engine: 'OBS Scene Sync active motion engine',
	obs_border_profile_id: 'OBS Border: active default profile ID',
	obs_border_profile: 'OBS Border: active default profile name',
	obs_pattern_profile_id: 'OBS Pattern: active default profile ID',
	obs_pattern_profile: 'OBS Pattern: active default profile name',
	obs_layout_count: 'OBS Layout Studio: saved scene layouts',
	obs_layout_active: 'OBS Layout Studio: active layout name for current OBS scene',
	obs_layout_active_id: 'OBS Layout Studio: active layout ID for current OBS scene',
	obs_source_slots_count: 'OBS Layout Studio: configured source slots',
	obs_source_pools_count: 'OBS Layout Studio: configured source pools',
	obs_slot_presets_count: 'OBS Layout Studio: saved slot routing presets',
	obs_slot_preset_active: 'OBS Layout Studio: active matching slot routing preset',
	obs_source_states_enabled: 'OBS Layout source states enabled (yes / no / unavailable)',
	obs_source_states_obs_connected: 'OBS Layout source states OBS connected (yes / no / unavailable)',
	obs_source_states_count: 'OBS Layout: saved source states',
	obs_source_states_active: 'OBS Layout: active source items',
	obs_source_states_modified: 'OBS Layout: modified source items',
	obs_source_states_transitioning: 'OBS Layout: transitioning source items',
	obs_source_states_unavailable: 'OBS Layout: unavailable source items',
	credit_suite_playing: 'Credit Suite: actively playing (yes / no)',
	credit_suite_state: 'Credit Suite: playback state (playing / paused / ended / disabled)',
	credit_suite_project_id: 'Credit Suite: active project ID',
	credit_suite_project: 'Credit Suite: active project name',
	credit_suite_time: 'Credit Suite: current time (M:SS)',
	credit_suite_duration: 'Credit Suite: total duration (M:SS)',
	credit_suite_remaining: 'Credit Suite: time remaining (M:SS)',
	credit_suite_progress: 'Credit Suite: playback progress (percent)',
	credit_suite_speed: 'Credit Suite: playback speed multiplier',
	credit_suite_mode: 'Credit Suite: project mode (credits / presentation)',
	credit_suite_program_project_id: 'Credit Suite: transport project ID',
	credit_suite_program_project: 'Credit Suite: transport project name',
	credit_suite_cue_id: 'Credit Suite: live slide ID',
	credit_suite_cue_name: 'Credit Suite: live slide name',
	credit_suite_cue_index: 'Credit Suite: live slide number (1-based)',
	credit_suite_cue_count: 'Credit Suite: slide count',
	credit_suite_next_cue_id: 'Credit Suite: next slide ID',
	credit_suite_next_cue_name: 'Credit Suite: next slide name',
	credit_suite_pending_cue_id: 'Credit Suite: pending slide ID',
	credit_suite_manual_hold: 'Credit Suite: manual hold (yes / no)',
	credit_suite_phase: 'Credit Suite: presentation phase',
	credit_suite_build_index: 'Credit Suite: current build index',
	credit_suite_build_count: 'Credit Suite: build count',
	credit_suite_remaining_builds: 'Credit Suite: remaining builds',
	credit_suite_recording: 'Credit Suite: rehearsal recording (yes / no)',
	credit_suite_program_revision: 'Credit Suite: live program revision',
	operator_profile_id: 'Operator Mode: active preset board ID',
	operator_profile: 'Operator Mode: active preset board name',
	operator_runbooks_count: 'Operator Mode: saved runbooks count',
	multiplayer_bingo_players: 'Multiplayer Bingo: active player cards',
	multiplayer_bingo_locked: 'Multiplayer Bingo: stamping locked (yes / no)',
	multiplayer_bingo_hidden: 'Multiplayer Bingo: overlay hidden (yes / no)',
	multiplayer_bingo_focused: 'Multiplayer Bingo: focused player name',
	multiplayer_bingo_winners: 'Multiplayer Bingo: winner count',
	mp_bingo_four_corners: 'Multiplayer Bingo: Four Corners win mode (yes / no)',
	mp_bingo_confirm_calls: 'Multiplayer Bingo: Host Confirm player calls mode (yes / no)',
	mp_bingo_pending_count: 'Multiplayer Bingo: pending player calls awaiting confirmation',
	music_overlay: 'Music overlay (visible / hidden)',
	viewers_average: 'Average viewers this session',
	stream_uptime: 'Time since the stream went live (H:MM:SS)',
	category_session_minutes: 'Minutes in this category this session',
	category_total_minutes: 'Total minutes in this category',
	game_name: 'Game name (IGDB)',
	game_year: 'Game release year (IGDB)',
	game_genres: 'Game genres (IGDB)',
	music_position: 'Music position (M:SS)',
	music_duration: 'Music length (M:SS)',
	music_remaining: 'Music time remaining (M:SS)',
	music_percent: 'Music progress (percent)',
	chat_messages: 'Chat messages this session',
	chat_chatters: 'Unique chatters this session',
	chat_emotes: 'Emotes used this session',
	chat_hashtags: 'Hashtags used this session',
	chat_raids: 'Raids this session',
	chat_followers: 'New followers this session',
	chat_subscribers: 'Subscribers this session (new and returning)',
	top_chatter: 'Top chatter this session',
	top_chatter_messages: 'Top chatter message count',
	last_chatter: 'Most recent chatter',
	top_chatter_5m: 'Top chatter, last 5 minutes',
	top_chatter_10m: 'Top chatter, last 10 minutes',
	top_chatter_15m: 'Top chatter, last 15 minutes',
	top_chatter_30m: 'Top chatter, last 30 minutes',
	top_chatter_60m: 'Top chatter, last hour',
	latest_event: 'Latest event (user and type)',
	latest_follow: 'Latest follower',
	latest_sub: 'Latest subscriber',
	latest_gift: 'Latest gifter',
	latest_bits: 'Latest cheer (user)',
	latest_donation: 'Latest donation (user)',
	latest_raid: 'Latest raider',
	timers_running: 'Timers currently running',
	matchup_title: 'Versus: match title',
	matchup_phase: 'Versus: match phase',
	matchup_status: 'Versus: match status',
	matchup_winner: 'Versus: winner',
	matchup_c1_name: 'Versus: competitor 1 name',
	matchup_c1_score: 'Versus: competitor 1 score',
	matchup_c1_rounds: 'Versus: competitor 1 round wins',
	matchup_c1_time: 'Versus: competitor 1 race time',
	matchup_c1_delta: 'Versus: competitor 1 race finish delta',
	matchup_c1_place: 'Versus: competitor 1 race finish placement',
	matchup_c2_name: 'Versus: competitor 2 name',
	matchup_c2_score: 'Versus: competitor 2 score',
	matchup_c2_rounds: 'Versus: competitor 2 round wins',
	matchup_c2_time: 'Versus: competitor 2 race time',
	matchup_c2_delta: 'Versus: competitor 2 race finish delta',
	matchup_c2_place: 'Versus: competitor 2 race finish placement',
	matchup_clock: 'Versus: match clock',
	matchup_clock_state: 'Versus: clock state (running / paused / off)',
	matchup_runner_timers_mode: 'Versus: speedrun timer display mode (finish / always)',
	poll_active: 'Polls: active poll running (yes / no)',
	poll_title: 'Polls: current or latest poll question',
	poll_total_votes: 'Polls: total votes cast',
	poll_remaining: 'Polls: time remaining (M:SS)',
	poll_leader: 'Polls: leading choice',
	poll_winner: 'Polls: winning choice',
	tournament_title: 'Tournament: bracket title',
	tournament_status: 'Tournament: bracket status (setup / active / completed)',
	tournament_format: 'Tournament: bracket format',
	tournament_round: 'Tournament: active match round label',
	tournament_e1_name: 'Tournament: active match entrant 1 name',
	tournament_e1_score: 'Tournament: active match entrant 1 game score',
	tournament_e1_rounds: 'Tournament: active match entrant 1 round wins',
	tournament_e2_name: 'Tournament: active match entrant 2 name',
	tournament_e2_score: 'Tournament: active match entrant 2 game score',
	tournament_e2_rounds: 'Tournament: active match entrant 2 round wins',
	tournament_pending_winner: 'Tournament: entrant who met win target (ready to advance)',
	tournament_champion: 'Tournament: crowned champion',
	tournament_focus: 'Tournament: live camera focus mode active (1 or 0)',
	tournament_bracket: 'Tournament: live bracket section (all / winners / losers / finals)',
	poll_tournament_focus: 'Poll Tournament: live camera focus mode active (1 or 0)',
	poll_tournament_bracket: 'Poll Tournament: live bracket section (all / winners / losers / finals)',
	tier_voting: 'Tier Maker: vote actively running (yes / no)',
	tier_vote_status: 'Tier Maker: vote status (idle / active / locked)',
	tier_item: 'Tier Maker: active item being ranked',
	tier_votes: 'Tier Maker: total votes cast on active item',
	tier_consensus: 'Tier Maker: winning tier label (e.g. S, A, B)',
	tier_agreement: 'Tier Maker: consensus agreement percent (e.g. 75%)',
	tier_time: 'Tier Maker: voting time remaining (seconds or open)',
	tier_title: 'Tier Maker: list title',
	tier_focused: 'Tier Maker: item focused on overlay (yes / no)',
	tier_focused_item: 'Tier Maker: focused item name',
	tier_placed_count: 'Tier Maker: placed items count',
	tier_unranked_count: 'Tier Maker: unranked items count',
	trivia_status: 'Trivia: phase status (idle / question / reveal)',
	trivia_question: 'Trivia: active question text',
	trivia_category: 'Trivia: active question category',
	trivia_choice_count: 'Trivia: active question choice count (2-6)',
	trivia_votes: 'Trivia: total votes cast on active question',
	trivia_remaining: 'Trivia: countdown seconds remaining',
	trivia_index: 'Trivia: current question 1-based index',
	trivia_total: 'Trivia: total questions in active bank',
	trivia_unplayed: 'Trivia: unplayed questions remaining in bank',
	trivia_correct_answer: 'Trivia: correct answer text',
	trivia_correct_letter: 'Trivia: correct answer letter',
	goals_total: 'Goals configured',
	goals_completed: 'Goals completed',
	session_started: 'Session start time',
	highlights_count: 'Saved highlights',
	sessions_count: 'Archived sessions',
	latest_bits_amount: 'Latest cheer amount',
	latest_donation_amount: 'Latest donation amount',
	latest_raid_viewers: 'Latest raid viewer count',
	hashtag_top: 'Top hashtag overall',
	hashtag_session_top: 'Top hashtag this session',
	game_developer: 'Game developer (IGDB)',
	game_rating: 'Game rating (IGDB)',
	clip_candidates: 'Clip candidates waiting',
	session_followers: 'New followers this session (Twitch)',
	session_subscribers: 'New subscribers this session (Twitch)',
	session_gift_subs: 'Gift subs this session',
	session_bits: 'Bits this session',
	session_donations: 'Donations this session',
	total_followers: 'Followers (current total)',
	total_subscribers: 'Subscribers (current total)',
	total_gift_subs: 'Gift subs (lifetime)',
	total_bits: 'Bits (lifetime)',
	total_donations: 'Donations (lifetime)',
	plan_now: 'Game Plan: playing now',
	plan_next: 'Game Plan: next scheduled game',
	plan_scheduled_count: 'Game Plan: scheduled games',
	plan_backlog_count: 'Game Plan: backlog games',
	weather_temp: 'Weather: temperature with unit',
	weather_condition: 'Weather: condition',
	weather_icon: 'Weather: icon (emoji)',
	weather_feels_like: 'Weather: feels like',
	weather_high_low: 'Weather: today high / low',
	weather_precip: 'Weather: chance of precipitation (percent)',
	weather_humidity: 'Weather: humidity (percent)',
	weather_wind: 'Weather: wind with unit and direction',
	milestone_stream_number: 'Stream number (milestone count)',
	milestone_total_hours: 'Total lifetime broadcast hours',
	milestone_total_time: 'Total lifetime broadcast time (formatted)',
	milestone_daily_streak: 'Daily stream streak (days)',
	milestone_weekly_streak: 'Weekly stream streak (weeks)',
	milestone_lifetime_chatters: 'Lifetime unique chatters',
	milestone_lifetime_messages: 'Lifetime chat messages',
	milestone_next_stream_goal: 'Next stream count goal',
	milestone_next_hours_goal: 'Next broadcast hours goal',
	milestone_stream_estimate_days: 'Estimated days to next stream milestone',
	milestone_hours_estimate_days: 'Estimated days to next broadcast hours milestone',
	milestone_chatters_estimate_days: 'Estimated days to next unique chatters milestone',
	randomizer_last_winner: 'Randomizer: last winner selected',
	randomizer_last_preset: 'Randomizer: last preset ID used',
	randomizer_last_mode: 'Randomizer: last display mode (roller / wheel / deck)',
	randomizer_last_duration: 'Randomizer: last spin duration (seconds)',
	randomizer_spinning: 'Randomizer: actively spinning (yes / no)',
	randomizer_remaining: 'Randomizer: choices left in the pool for the last-used preset',
	randomizer_removed: 'Randomizer: choices currently removed (eliminated or taken out)',
	randomizer_elimination: 'Randomizer: elimination mode for the last-used preset (on / off)',
}

const mss = (sec) => {
	const s = Math.max(0, Math.round(Number(sec) || 0))
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
const hms = (ms) => {
	const s = Math.max(0, Math.floor(ms / 1000))
	return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
const clockTime = (iso) => (iso ? new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '')

const obsSlotShape = (slots) => JSON.stringify((slots || []).map((slot) => [slot.id, slot.name || slot.id]))

function obsSlotEntries(slots) {
	const seen = new Set()
	return (slots || []).map((slot) => {
		const base = slug(slot.name || slot.id) || slug(slot.id)
		let s = base
		if (seen.has(s)) s = `${base}_${slug(slot.id)}`
		seen.add(s)
		return { slot, slug: s }
	})
}

function obsLayoutSceneEntries(obsLayout) {
	const names = []
	const added = new Set()
	for (const layout of obsLayout?.layouts || []) {
		const sc = String(layout?.sceneName || '').trim()
		if (sc && !added.has(sc)) {
			added.add(sc)
			names.push(sc)
		}
	}
	for (const sc of Object.keys(obsLayout?.activeLayoutsByScene || {})) {
		const clean = String(sc || '').trim()
		if (clean && !added.has(clean)) {
			added.add(clean)
			names.push(clean)
		}
	}
	const seen = new Set()
	return names.map((sceneName, idx) => {
		const base = slug(sceneName) || `scene_${idx + 1}`
		let s = base
		if (seen.has(s)) s = `${base}_${idx + 1}`
		seen.add(s)
		return { sceneName, slug: s }
	})
}

const obsLayoutSceneShape = (obsLayout) =>
	JSON.stringify(obsLayoutSceneEntries(obsLayout).map((entry) => [entry.sceneName, entry.slug]))

const LIVE_DISPLAY_VAR_KINDS = new Set([
	'lower-third',
	'quote-card',
	'status-bug',
	'score-bug',
	'splits',
	'timeline',
	'clock',
])

function liveDisplayEntries(displays) {
	const seen = new Set()
	return (displays || [])
		.filter((d) => d && LIVE_DISPLAY_VAR_KINDS.has(d.kind || d.type))
		.map((display) => {
			const base = slug(display.name || display.id) || slug(display.id)
			let s = base
			if (seen.has(s)) s = `${base}_${slug(display.id)}`
			seen.add(s)
			return { display, kind: display.kind || display.type, slug: s }
		})
}

const liveDisplayShape = (displays) =>
	JSON.stringify(liveDisplayEntries(displays).map((entry) => [entry.display.id, entry.kind, entry.slug]))

function defineVariables(self) {
	const defs = {}
	for (const [id, name] of Object.entries(STATIC_VARS)) defs[id] = { name }
	for (const t of Object.values(self.state.timers)) {
		const s = slug(t.id)
		defs[`timer_${s}_remaining`] = { name: `Timer ${t.label || t.id}: time` }
		defs[`timer_${s}_state`] = { name: `Timer ${t.label || t.id}: state` }
	}
	for (const v of (self.state.status && self.state.status.customVars) || [])
		defs[`var_${slug(v.name)}`] = { name: `StreamPulse variable: ${v.key || v.name}` }
	defs.chat_last_command = { name: 'Chat bot: last command or trigger used' }
	defs.chat_last_user = { name: 'Chat bot: who used it' }
	defs.chat_bot_state = { name: 'Chat bot: on or off' }
	for (const k of self.state.wantedPlaceholders || []) defs[`ph_${slug(k)}`] = { name: `Placeholder: ${k}` }
	for (const g of self.state.goals) {
		const s = slug(g.id)
		defs[`goal_${s}_percent`] = { name: `Goal ${g.title || g.id}: percent` }
		defs[`goal_${s}_progress`] = { name: `Goal ${g.title || g.id}: progress / target` }
	}
	for (const o of Object.values(self.state.pages)) {
		const s = slug(o.id)
		defs[`overlay_${s}_page`] = { name: `Overlay ${o.overlayName}: current page` }
		defs[`overlay_${s}_page_number`] = { name: `Overlay ${o.overlayName}: current page number` }
	}
	for (const sh of self.state.slideshows) {
		const s = slug(`${sh.overlayId}_${sh.elementId}`)
		defs[`slideshow_${s}_position`] = { name: `Slideshow ${sh.name}: slide (position/count)` }
		defs[`slideshow_${s}_state`] = { name: `Slideshow ${sh.name}: state (playing / paused / offline)` }
	}
	for (const set of self.state.variableSets || []) {
		const prefix = setPrefix(set.id)
		const name = set.name || set.id
		defs[`${prefix}_rotation`] = { name: `Variable Set ${name}: rotation (on / off)` }
		defs[`${prefix}_rotation_entry`] = { name: `Variable Set ${name}: rotation entry` }
		defs[`${prefix}_active`] = { name: `Variable Set ${name}: active entry` }
		for (let i = 1; i <= set.slotsCount; i++) defs[`${prefix}_slot${i}`] = { name: `Variable Set ${name}: slot ${i}` }
	}
	self.variableSetShape = setShape(self.state.variableSets)
	self.customVariableShape = JSON.stringify((self.state.status?.customVars || []).map((v) => [v.name, v.key || v.name]))
	for (const { slot, slug: s } of obsSlotEntries(self.state.obsLayout?.sourceSlots)) {
		const label = slot.name || slot.id
		defs[`obs_slot_${s}_active`] = { name: `OBS Slot ${label}: active input` }
		defs[`obs_slot_${s}_mode`] = { name: `OBS Slot ${label}: source, hidden or standby` }
		defs[`obs_slot_${s}_audio`] = { name: `OBS Slot ${label}: active input primary audio source` }
		defs[`obs_slot_${s}_audio_obs`] = { name: `OBS Slot ${label}: active audio source (OBS variable format)` }
		defs[`obs_slot_${s}_audio_sources`] = { name: `OBS Slot ${label}: active input linked audio sources` }
		defs[`obs_slot_${s}_audio_muted`] = { name: `OBS Slot ${label}: slot audio muted (yes / no)` }
		defs[`obs_slot_${s}_standby_source`] = { name: `OBS Slot ${label}: standby input (empty = border background)` }
		defs[`obs_slot_${s}_pool`] = { name: `OBS Slot ${label}: linked pool` }
		defs[`obs_slot_${s}_count`] = { name: `OBS Slot ${label}: input count` }
	}
	self.obsSlotShape = obsSlotShape(self.state.obsLayout?.sourceSlots)
	for (const { sceneName, slug: s } of obsLayoutSceneEntries(self.state.obsLayout)) {
		defs[`obs_layout_${s}_active`] = { name: `OBS Layout (${sceneName}): active layout name` }
		defs[`obs_layout_${s}_active_id`] = { name: `OBS Layout (${sceneName}): active layout ID` }
	}
	self.obsLayoutSceneShape = obsLayoutSceneShape(self.state.obsLayout)
	for (const speaker of self.state.speakers || []) {
		const prefix = speakerVariablePrefix(speaker)
		const label = `Speaker ${speaker.overlayName || speaker.overlayId} / ${speaker.name || speaker.elementId}`
		for (const [suffix, [, name]] of Object.entries({ ...SPEAKER_VARS, ...SPEAKER_VISIBILITY_VARS })) {
			defs[`${prefix}_${suffix}`] = { name: `${label}: ${name}` }
		}
		defs[`${prefix}_audio_source`] = { name: `${label}: OBS audio input name` }
	}
	for (const { display, kind, slug: s } of liveDisplayEntries(self.state.variableDisplays)) {
		const label = `Display ${display.name || display.id}`
		if (kind === 'score-bug') {
			defs[`display_${s}_score_a`] = { name: `${label}: Side A score` }
			defs[`display_${s}_score_b`] = { name: `${label}: Side B score` }
			defs[`display_${s}_series_a`] = { name: `${label}: Side A series wins` }
			defs[`display_${s}_series_b`] = { name: `${label}: Side B series wins` }
			defs[`display_${s}_round`] = { name: `${label}: round label` }
		} else if (kind === 'clock') {
			defs[`display_${s}_visible`] = { name: `${label}: visible (yes / no)` }
			defs[`display_${s}_mode`] = { name: `${label}: mode (digital / analog / analog-digital)` }
		} else if (kind === 'lower-third' || kind === 'quote-card' || kind === 'status-bug') {
			defs[`display_${s}_visible`] = { name: `${label}: visible (yes / no)` }
			defs[`display_${s}_index`] = { name: `${label}: active cue/state (1-based)` }
		} else if (kind === 'splits' || kind === 'timeline') {
			defs[`display_${s}_index`] = { name: `${label}: active segment (1-based)` }
		}
	}
	self.liveDisplayShape = liveDisplayShape(self.state.variableDisplays)
	self.setVariableDefinitions(Object.entries(defs).map(([variableId, def]) => ({ variableId, name: def.name })))
	self.variableKeys = Object.keys(defs).join(',')
}

function updateVariables(self) {
	const { status: st, timers, goals, alerts } = self.state
	const values = {}
	const yn = (v) => (v ? 'yes' : 'no')
	values.streampulse_online = yn(self.state.online)
	values.streampulse_uptime = st && Number.isFinite(st.uptime) ? hms(st.uptime * 1000) : ''
	values.streampulse_started = (st && st.processStartedAt) || ''
	values.community_insights_status = communityInsightsStatus(
		self.state.online === false ? null : self.state.communityInsights,
	)
	const obs = self.state.online === false ? null : st?.obs
	values.obs_connected = yn(obs?.connected)
	values.obs_connecting = yn(obs?.connecting)
	values.obs_status = obsConnectionStatus(obs)
	values.obs_scene_sync = yn(obs?.sceneSyncEnabled)
	values.obs_scene = obs?.currentProgramScene || ''
	values.obs_last_error = obs?.lastError || ''
	values.obs_active_engine = obs?.activeEngine || ''
	for (const [prefix, studio] of [
		['obs_border', self.state.obsBorders],
		['obs_pattern', self.state.obsPatterns],
	]) {
		const active = self.state.online === false ? null : studio
		values[`${prefix}_profile_id`] = active?.activeProfileId || ''
		values[`${prefix}_profile`] = active?.profiles?.find((profile) => profile.id === active.activeProfileId)?.name || ''
	}
	for (const speaker of self.state.speakers || []) {
		const prefix = speakerVariablePrefix(speaker)
		for (const [suffix, [field]] of Object.entries(SPEAKER_VARS)) {
			values[`${prefix}_${suffix}`] = speakerFieldValue(speaker, field) || ''
		}
		for (const [suffix, [field]] of Object.entries(SPEAKER_VISIBILITY_VARS)) {
			values[`${prefix}_${suffix}`] = yn(speakerFieldVisible(speaker, field))
		}
		values[`${prefix}_audio_source`] = speaker.speakerBadge?.audio?.inputName || ''
	}
	if (st) {
		values.session_phase = st.sessionPhase || ''
		values.live = yn(st.viewers && st.viewers.live)
		values.viewers = (st.viewers && st.viewers.current) || 0
		values.viewers_peak = (st.viewers && st.viewers.peak) || 0
		values.stream_title = (st.stream && st.stream.title) || ''
		values.stream_category = (st.stream && st.stream.category && st.stream.category.name) || ''
		values.track = (st.music && st.music.track) || ''
		values.artist = (st.music && st.music.artist) || ''
		values.album = (st.music && st.music.album) || ''
		values.music_state = (st.music && st.music.state) || ''
		values.ssn_connected = yn(st.ssn && st.ssn.connected)
		values.twitch_connected = yn(st.twitch && st.twitch.hasToken)
		values.music_overlay = self.state.musicOverlayVisible === false ? 'hidden' : 'visible'
		const v = st.viewers || {}
		const cat = (st.stream && st.stream.category) || {}
		const game = (st.stream && st.stream.game) || {}
		const m = st.music || {}
		const ssn = st.ssn || {}
		values.viewers_average = Math.round(v.average || 0)
		values.stream_uptime = v.live && st.streamStartedAt ? hms(Date.now() - Date.parse(st.streamStartedAt)) : ''
		values.category_session_minutes = cat.sessionMinutes || 0
		values.category_total_minutes = cat.totalMinutes || 0
		values.game_name = game.igdbName || game.name || ''
		values.game_year = game.releaseYear || ''
		values.game_genres = Array.isArray(game.genres) ? game.genres.join(', ') : ''
		values.music_position = mss(m.position)
		values.music_duration = mss(m.duration)
		values.music_remaining = mss((m.duration || 0) - (m.position || 0))
		values.music_percent = m.duration ? Math.min(100, Math.round(((m.position || 0) / m.duration) * 100)) : 0
		values.chat_messages = ssn.messages || 0
		values.chat_chatters = ssn.chatters || 0
		values.chat_emotes = ssn.emotes || 0
		values.chat_hashtags = ssn.hashtags || 0
		values.chat_raids = ssn.raids || 0
		values.chat_followers = ssn.followers || 0
		values.chat_subscribers = ssn.subscribers || 0
		const top = (st.topChatters || [])[0]
		values.top_chatter = top ? top.chatname : ''
		values.top_chatter_messages = top ? top.messageCount : 0
		values.last_chatter = (st.recentChat || {}).last || ''
		for (const m of [5, 10, 15, 30, 60]) {
			const w = ((st.recentChat || {}).windows || {})[m]
			values[`top_chatter_${m}m`] = w ? w.name : ''
		}
		const events = st.recentEvents || []
		const latest = (type) => (events.find((e) => e.type === type) || {}).user || ''
		values.latest_event = events[0] ? `${events[0].user} (${events[0].type})` : ''
		values.latest_follow = latest('follow')
		values.latest_sub = latest('sub')
		values.latest_gift = latest('gift')
		values.latest_bits = latest('bits')
		values.latest_donation = latest('donation')
		values.latest_raid = latest('raid')
		values.timers_running = (st.timers && st.timers.running) || 0
		values.goals_total = (st.goals && st.goals.total) || 0
		values.goals_completed = (st.goals && st.goals.completed) || 0
		values.session_started = clockTime(st.startedAt)
		values.highlights_count = (st.library && st.library.highlights) || 0
		values.sessions_count = (st.library && st.library.sessions) || 0
		const detail = (type) => (events.find((e) => e.type === type) || {}).detail || ''
		values.latest_bits_amount = detail('bits')
		values.latest_donation_amount = detail('donation')
		values.latest_raid_viewers = (detail('raid').match(/\d+/) || [''])[0]
		const pop = st.popularHashtags || {}
		values.hashtag_top = (pop.overall && pop.overall[0] && pop.overall[0].tag) || ''
		values.hashtag_session_top = (pop.session && pop.session[0] && pop.session[0].tag) || ''
		values.game_developer = (Array.isArray(game.developers) && game.developers[0]) || ''
		values.game_rating = game.rating || ''
		values.clip_candidates = (st.library && st.library.clipCandidates) || 0
		const gm = st.goalMetrics || {}
		const ses = gm.session || {}
		const per = gm.persistent || {}
		values.session_followers = ses.followers || 0
		values.session_subscribers = ses.subscribers || 0
		values.session_gift_subs = ses.gift_subs || 0
		values.session_bits = ses.bits || 0
		values.session_donations = ses.donations || 0
		values.total_followers = per.followers || 0
		values.total_subscribers = per.subscribers || 0
		values.total_gift_subs = per.gift_subs || 0
		values.total_bits = per.bits || 0
		values.total_donations = per.donations || 0
		const ms = st.milestones || {}
		values.milestone_stream_number = ms.stream_number || 0
		values.milestone_total_hours = ms.total_hours || 0
		values.milestone_total_time = ms.total_time || ''
		values.milestone_daily_streak = ms.streak_days || 0
		values.milestone_weekly_streak = ms.streak_weeks || 0
		values.milestone_lifetime_chatters = ms.lifetime_chatters || 0
		values.milestone_lifetime_messages = ms.lifetime_messages || 0
		values.milestone_next_stream_goal = ms.next_stream_goal || 0
		values.milestone_next_hours_goal = ms.next_hours_goal || 0
		for (const type of ['streams', 'hours', 'chatters']) {
			const key = type === 'streams' ? 'stream' : type
			const days = (ms.milestones || []).find((item) => item.type === type)?.pace?.days
			values[`milestone_${key}_estimate_days`] = Number.isFinite(days) ? days : ''
		}
	}
	const plan = (self.state.gamePlan && self.state.gamePlan.items) || []
	values.plan_now = (plan.find((g) => g.playingNow) || {}).name || ''
	values.plan_next = (plan.find((g) => g.status === 'scheduled' && !g.playingNow) || {}).name || ''
	values.plan_scheduled_count = plan.filter((g) => g.status === 'scheduled').length
	values.plan_backlog_count = plan.filter((g) => g.status === 'backlog').length
	const w = self.state.weather
	const wx = w && w.enabled && w.ok ? w : null
	values.weather_temp = wx ? `${wx.temp}${wx.unit || ''}` : ''
	values.weather_condition = wx ? wx.condition || '' : ''
	values.weather_icon = wx ? wx.icon || '' : ''
	values.weather_feels_like = wx ? `${wx.feels_like}${wx.unit || ''}` : ''
	values.weather_high_low = wx ? `${wx.high}${wx.unit || ''} / ${wx.low}${wx.unit || ''}` : ''
	values.weather_precip = wx ? (wx.precip_chance ?? '') : ''
	values.weather_humidity = wx ? (wx.humidity ?? '') : ''
	values.weather_wind = wx ? `${wx.wind} ${wx.wind_unit || ''} ${wx.wind_dir || ''}`.trim() : ''
	for (const sh of self.state.slideshows) {
		const s = slug(`${sh.overlayId}_${sh.elementId}`)
		values[`slideshow_${s}_position`] = sh.live ? `${sh.position}/${sh.count}` : ''
		values[`slideshow_${s}_state`] = !sh.live ? 'offline' : sh.paused ? 'paused' : 'playing'
	}
	values.alerts_pending = alerts ? alerts.pending : 0
	values.alerts_paused = yn(alerts && alerts.paused)
	values.alerts_muted = yn(alerts && alerts.muted)
	for (const t of Object.values(timers)) {
		const s = slug(t.id)
		values[`timer_${s}_remaining`] = t.formattedRemaining || ''
		values[`timer_${s}_state`] = t.state || ''
	}
	for (const o of Object.values(self.state.pages)) {
		const s = slug(o.id)
		values[`overlay_${s}_page`] = o.name || ''
		values[`overlay_${s}_page_number`] = `${o.index + 1}/${o.count}`
	}
	for (const v of (st && st.customVars) || []) values[`var_${slug(v.name)}`] = String(v.value)
	values.chat_last_command = (self.state.chatLast && self.state.chatLast.name) || ''
	values.chat_last_user = (self.state.chatLast && self.state.chatLast.user) || ''
	values.chat_bot_state = self.state.chatEnabled ? 'on' : 'off'
	for (const k of self.state.wantedPlaceholders || [])
		values[`ph_${slug(k)}`] = String((self.state.placeholders || {})[k] ?? '')
	for (const g of goals) {
		const s = slug(g.id)
		values[`goal_${s}_percent`] = `${g.percent || 0}%`
		values[`goal_${s}_progress`] = `${g.progress || 0}/${g.target || 0}`
	}
	values.randomizer_last_winner = (self.state.randomizerLast && self.state.randomizerLast.winner) || ''
	values.randomizer_last_preset = (self.state.randomizerLast && self.state.randomizerLast.preset) || ''
	values.randomizer_last_mode = (self.state.randomizerLast && self.state.randomizerLast.mode) || 'roller'
	values.randomizer_last_duration = Number(self.state.randomizerLast && self.state.randomizerLast.duration) || 6
	values.randomizer_spinning = yn(self.state.randomizerSpinning)
	const rzPresets = self.state.randomizerPresets || []
	const rzId = self.state.randomizerLast && self.state.randomizerLast.preset
	const rz = rzPresets.find((p) => p.id === rzId) || (rzId ? null : rzPresets[0])
	const rzRemoved = rz ? (rz.eliminated || []).length : 0
	values.randomizer_remaining = rz ? Math.max(0, (rz.choices || []).length - rzRemoved) : ''
	values.randomizer_removed = rz ? rzRemoved : ''
	values.randomizer_elimination = rz && rz.eliminationMode ? 'on' : 'off'
	const mu = self.state.matchup
	const mc = (mu && mu.competitors) || []
	const fmtT = (sec) => {
		const t = Math.max(0, Number(sec) || 0)
		const h = Math.floor(t / 3600)
		const m = Math.floor((t % 3600) / 60)
		const s = (t % 60).toFixed(2).padStart(5, '0')
		return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${String(m).padStart(2, '0')}:${s}`
	}
	values.matchup_title = (mu && mu.title) || ''
	values.matchup_phase = (mu && mu.phase) || ''
	values.matchup_status = (mu && mu.status) || ''
	values.matchup_winner = (mu && mu.winner) || ''
	const clk = mu && mu.clock
	const timersMode = clk && clk.runnerTimersMode === 'always' ? 'always' : 'finish'
	values.matchup_runner_timers_mode = timersMode
	for (let i = 0; i < 2; i++) {
		const c = mc[i]
		values[`matchup_c${i + 1}_name`] = c ? c.name || '' : ''
		values[`matchup_c${i + 1}_score`] = c ? c.score || 0 : 0
		values[`matchup_c${i + 1}_rounds`] = c ? c.rounds || 0 : 0
		const tmr = c && c.timer
		const showTime =
			tmr && (tmr.finished || timersMode === 'always' || (clk && clk.mode !== 'race'))
				? tmr.finishTime || fmtT(tmr.elapsed)
				: ''
		values[`matchup_c${i + 1}_time`] = showTime
		values[`matchup_c${i + 1}_delta`] = tmr && tmr.finished ? tmr.delta || '' : ''
		values[`matchup_c${i + 1}_place`] = tmr && tmr.finished && tmr.place ? `#${tmr.place}` : ''
	}
	values.matchup_clock = !clk || !clk.enabled ? '' : fmtT(clk.mode === 'countdown' ? clk.remaining : clk.elapsed)
	values.matchup_clock_state = !clk || !clk.enabled ? 'off' : clk.isRunning ? 'running' : 'paused'

	const pollObj = self.state.poll || (st && st.poll) || null
	const pollIsActive = !!(pollObj && (pollObj.status === 'ACTIVE' || pollObj.status === 'active' || pollObj.active))
	values.poll_active = yn(pollIsActive)
	values.poll_title = (pollObj && (pollObj.title || pollObj.question)) || ''
	const pollChoices = pollObj && Array.isArray(pollObj.choices) ? pollObj.choices : []
	const totalVotes =
		pollObj && Number.isFinite(pollObj.totalVotes)
			? pollObj.totalVotes
			: pollChoices.reduce((sum, ch) => sum + (Number(ch.votes) || 0), 0)
	values.poll_total_votes = totalVotes
	const pollRemSec =
		pollIsActive && pollObj.endsAt
			? Math.max(0, Math.ceil((Date.parse(pollObj.endsAt) - Date.now()) / 1000))
			: Number(pollObj && pollObj.remaining) || 0
	values.poll_remaining = pollIsActive ? mss(pollRemSec) : ''
	const sortedChoices = pollChoices.slice().sort((a, b) => (Number(b.votes) || 0) - (Number(a.votes) || 0))
	values.poll_leader = sortedChoices[0] && (Number(sortedChoices[0].votes) || 0) > 0 ? sortedChoices[0].label || '' : ''
	values.poll_winner =
		(pollObj && (pollObj.winnerLabel || (pollObj.winner && pollObj.winner.label) || pollObj.winner)) || ''

	const tr = self.state.tournament || self.state.pollTournament || null
	values.tournament_title = (tr && tr.title) || ''
	values.tournament_status = (tr && tr.status) || ''
	values.tournament_format = (tr && tr.format) || ''
	values.tournament_champion = (tr && tr.champion) || ''
	const trMatches = tr && Array.isArray(tr.matches) ? tr.matches : []
	const eName = (e) => (e && typeof e === 'object' ? e.name || '' : String(e || ''))
	const eScore = (m, idx) => {
		const e = idx === 0 ? m && m.entrant1 : m && m.entrant2
		if (e && typeof e === 'object' && e.score !== undefined) return Number(e.score) || 0
		if (m && Array.isArray(m.scores) && m.scores[idx] !== undefined) return Number(m.scores[idx]) || 0
		return Number(idx === 0 ? m && m.score1 : m && m.score2) || 0
	}
	const eRounds = (m, idx) => {
		const e = idx === 0 ? m && m.entrant1 : m && m.entrant2
		if (e && typeof e === 'object' && e.rounds !== undefined) return Number(e.rounds) || 0
		return Number(idx === 0 ? m && m.rounds1 : m && m.rounds2) || 0
	}
	const activeMatch =
		(tr && tr.activeMatchId && trMatches.find((m) => m.id === tr.activeMatchId)) ||
		trMatches.find(
			(m) =>
				!m.isBye &&
				m.status !== 'COMPLETED' &&
				m.status !== 'completed' &&
				eName(m.entrant1) &&
				eName(m.entrant1) !== 'TBD' &&
				eName(m.entrant2) &&
				eName(m.entrant2) !== 'TBD',
		) ||
		null
	values.tournament_round =
		(activeMatch && (activeMatch.roundName || activeMatch.roundLabel || activeMatch.label)) || ''
	values.tournament_e1_name = activeMatch ? eName(activeMatch.entrant1) : ''
	values.tournament_e1_score = activeMatch ? eScore(activeMatch, 0) : 0
	values.tournament_e1_rounds = activeMatch ? eRounds(activeMatch, 0) : 0
	values.tournament_e2_name = activeMatch ? eName(activeMatch.entrant2) : ''
	values.tournament_e2_score = activeMatch ? eScore(activeMatch, 1) : 0
	values.tournament_e2_rounds = activeMatch ? eRounds(activeMatch, 1) : 0
	let pendingWinner = (activeMatch && activeMatch.pendingWinner) || ''
	if (!pendingWinner && tr && activeMatch && activeMatch.status !== 'COMPLETED' && activeMatch.status !== 'completed') {
		const target = Number(activeMatch.targetScore || tr.targetScore) || 0
		if (target > 0 && tr.scoringType !== 'points' && tr.scoreFormat !== 'points') {
			if (eScore(activeMatch, 0) >= target) pendingWinner = eName(activeMatch.entrant1)
			else if (eScore(activeMatch, 1) >= target) pendingWinner = eName(activeMatch.entrant2)
		}
	}
	values.tournament_pending_winner = pendingWinner

	const vt = self.state.tournament
	const pt = self.state.pollTournament
	values.tournament_focus = vt?.viewSettings?.focus ? 1 : 0
	values.tournament_bracket = vt?.viewSettings?.bracket || 'all'
	values.poll_tournament_focus = pt?.viewSettings?.focus ? 1 : 0
	values.poll_tournament_bracket = pt?.viewSettings?.bracket || 'all'

	const tl = self.state.tierList || self.state.status?.tierList
	const tlVote = tl?.activeVote
	const tlVoting = Boolean(tlVote && tlVote.status !== 'ENDED')
	values.tier_voting = yn(tlVoting)
	values.tier_vote_status = tlVote ? (tlVote.status || 'active').toLowerCase() : 'idle'
	values.tier_item = tlVote?.itemName || ''
	values.tier_votes = String(tlVote?.consensus?.totalVotes ?? 0)
	values.tier_consensus = tlVote?.consensus?.consensusTier?.label || ''
	values.tier_agreement = tlVote?.consensus?.agreementPercent != null ? `${tlVote.consensus.agreementPercent}%` : ''
	values.tier_time = !tlVote
		? '0'
		: !tlVote.endsAt
			? 'open'
			: String(Math.max(0, Math.round((tlVote.endsAt - Date.now()) / 1000)))
	values.tier_title = tl?.title || ''
	const tlItems = Array.isArray(tl?.items) ? tl.items : []
	const tlFocusedId = tl?.focusedItemId || ''
	const tlFocusedObj = tlFocusedId ? tlItems.find((it) => it.id === tlFocusedId) : null
	values.tier_focused = yn(Boolean(tlFocusedId))
	values.tier_focused_item = tlFocusedObj?.name || ''
	values.tier_placed_count = String(
		tl?.placedCount ?? tlItems.filter((it) => Boolean(it.tierId)).length,
	)
	values.tier_unranked_count = String(
		tl?.unrankedCount ?? tlItems.filter((it) => !it.tierId).length,
	)

	const triviaState = self.state.trivia || self.state.status?.trivia
	const triviaQ = triviaState?.activeQuestion
	values.trivia_status = triviaState?.status || 'idle'
	values.trivia_question = triviaQ?.question || ''
	values.trivia_category = triviaQ?.category || ''
	values.trivia_choice_count = String(triviaQ?.choices?.length || 0)
	values.trivia_votes = String(triviaQ?.totalVotes ?? triviaState?.totalVotes ?? 0)
	values.trivia_remaining = String(triviaQ?.remainingSeconds ?? triviaState?.remainingSeconds ?? 0)
	values.trivia_index =
		triviaState?.currentIndex != null && triviaState.currentIndex >= 0 ? String(triviaState.currentIndex + 1) : '0'
	values.trivia_total = String(triviaState?.totalQuestions ?? triviaState?.questions?.length ?? 0)
	values.trivia_unplayed = String(
		triviaState?.unplayedCount ?? (triviaState?.questions ? triviaState.questions.filter((q) => !q.done).length : 0),
	)
	const correctIndex = triviaState?.status === 'reveal' ? triviaQ?.correctIndex : null
	const correctChoice = correctIndex != null ? triviaQ?.choices?.[correctIndex] : null
	values.trivia_correct_answer = correctChoice?.text || ''
	values.trivia_correct_letter =
		correctChoice?.letter || (correctIndex != null ? String.fromCharCode(65 + correctIndex) : '')

	const cs = self.state.creditSuite
	const csEnabled = cs && cs.enabled !== false
	const csProjects = Array.isArray(cs?.projects) ? cs.projects : []
	const csActiveId = csEnabled ? cs.activeProjectId || '' : ''
	const csActive = csProjects.find((p) => p.id === csActiveId) || null
	const csTransport = csEnabled ? cs.transport || {} : {}
	const csPresentation = csTransport.mode === 'presentation'
	const csIndefinite = csPresentation && !!csTransport.cueId && csTransport.durationSec === null
	const csPlaying = Boolean(csEnabled && csTransport.playing)
	const csTime = Number(csTransport.timeSec) || 0
	const csDur = Number(csTransport.durationSec) || 0
	const csRem = Number.isFinite(Number(csTransport.remainingSec))
		? Math.max(0, Number(csTransport.remainingSec))
		: Math.max(0, csDur - csTime)
	const csPct = Number.isFinite(Number(csTransport.progressPct))
		? Number(csTransport.progressPct)
		: csDur > 0
			? Math.min(100, Math.round((csTime / csDur) * 100))
			: 0
	const csSpeed = Number(csTransport.speedRate) || 1
	const obsSlots = self.state.obsLayout?.sourceSlots || []
	const obsPools = self.state.obsLayout?.sourcePools || []
	const obsSlotPresets = self.state.obsLayout?.sourceSlotPresets || []
	const obsSlotsById = new Map(obsSlots.map((slot) => [slot.id, slot]))
	const obsPoolsById = new Map(obsPools.map((pool) => [pool.id, pool]))
	const activeSlotPreset = obsSlotPresets.find((preset) => {
		const assignments = Array.isArray(preset?.assignments) ? preset.assignments : []
		if (!assignments.length) return false
		return assignments.every((entry) => {
			const slot = obsSlotsById.get(entry.slotId)
			return Boolean(
				slot &&
				String(slot.selectedSource || '') === String(entry.sourceName || '') &&
				(slot.selectedSource || (slot.emptyMode || 'hidden') === (entry.emptyMode || 'hidden')),
			)
		})
	})
	const activeLayoutsByScene = self.state.obsLayout?.activeLayoutsByScene || {}
	const currentProgramScene = obs?.currentProgramScene || self.state.obsLayout?.currentProgramScene || ''
	const currentActiveLayout =
		(currentProgramScene && activeLayoutsByScene[currentProgramScene]) || self.state.obsLayout?.activeLayout || null
	values.obs_layout_count = String((self.state.obsLayout?.layouts || []).length)
	values.obs_layout_active = currentActiveLayout?.name || ''
	values.obs_layout_active_id = currentActiveLayout?.id || ''
	for (const { sceneName, slug: s } of obsLayoutSceneEntries(self.state.obsLayout)) {
		const entry = activeLayoutsByScene[sceneName] || null
		values[`obs_layout_${s}_active`] = entry?.name || ''
		values[`obs_layout_${s}_active_id`] = entry?.id || ''
	}
	values.obs_source_slots_count = String(obsSlots.length)
	values.obs_source_pools_count = String(obsPools.length)
	values.obs_slot_presets_count = String(obsSlotPresets.length)
	values.obs_slot_preset_active = activeSlotPreset ? activeSlotPreset.name || activeSlotPreset.id || '' : ''
	for (const { slot, slug: s } of obsSlotEntries(obsSlots)) {
		const pool = slot.poolId ? obsPoolsById.get(slot.poolId) : null
		const activeEntry = slot.selectedSource
			? (slot.sources || []).find((entry) => entry?.sourceName === slot.selectedSource)
			: null
		const audioList = Array.isArray(activeEntry?.audioSources) ? activeEntry.audioSources.filter(Boolean) : []
		const primaryAudio = audioList[0] || ''
		values[`obs_slot_${s}_active`] = slot.selectedSource || (slot.emptyMode === 'standby' ? 'Standby' : 'Hidden')
		values[`obs_slot_${s}_mode`] = slot.selectedSource ? 'source' : slot.emptyMode === 'standby' ? 'standby' : 'hidden'
		values[`obs_slot_${s}_audio`] = primaryAudio
		values[`obs_slot_${s}_audio_obs`] = primaryAudio.replace(/[^a-zA-Z0-9_-]/g, '_')
		values[`obs_slot_${s}_audio_sources`] = audioList.join(', ')
		values[`obs_slot_${s}_audio_muted`] = yn(Boolean(slot.audioMuted))
		values[`obs_slot_${s}_standby_source`] = slot.standbySource || ''
		values[`obs_slot_${s}_pool`] = pool ? pool.name || pool.id || '' : ''
		values[`obs_slot_${s}_count`] = String((slot.sources || []).length)
	}
	const sourceStates = self.state.online === false ? null : self.state.obsSourceStates
	values.obs_source_states_enabled = sourceStates ? yn(sourceStates.enabled) : 'unavailable'
	values.obs_source_states_obs_connected = sourceStates ? yn(sourceStates.obsConnected) : 'unavailable'
	values.obs_source_states_count = sourceStates ? String((sourceStates.states || []).length) : ''
	for (const status of ['active', 'modified', 'transitioning', 'unavailable']) {
		values[`obs_source_states_${status}`] = sourceStates
			? String((sourceStates.items || []).filter((item) => item.status === status).length)
			: ''
	}
	values.credit_suite_playing = yn(csPlaying)
	values.credit_suite_state = !csEnabled
		? 'disabled'
		: csTransport.state || (csPlaying ? 'playing' : csDur > 0 && csTime >= csDur - 0.01 ? 'ended' : 'paused')
	values.credit_suite_project_id = csActiveId
	values.credit_suite_project = csActive?.name || csTransport.projectName || ''
	values.credit_suite_time = csEnabled ? mss(csTime) : ''
	values.credit_suite_duration = csEnabled && csIndefinite ? 'Hold' : csEnabled && csDur > 0 ? mss(csDur) : ''
	values.credit_suite_remaining =
		csEnabled && csPresentation && !!csTransport.cueId && csTransport.remainingSec === null
			? 'Hold'
			: csEnabled && csDur > 0
				? mss(csRem)
				: ''
	values.credit_suite_progress = csEnabled && !csIndefinite ? `${csPct}%` : ''
	values.credit_suite_speed = csEnabled ? `${Number(csSpeed.toFixed(2))}x` : ''
	values.credit_suite_mode = csEnabled ? csTransport.mode || csActive?.mode || 'credits' : ''
	values.credit_suite_program_project_id = csEnabled ? csTransport.projectId || '' : ''
	values.credit_suite_program_project = csEnabled ? csTransport.projectName || '' : ''
	values.credit_suite_cue_id = csPresentation ? csTransport.cueId || '' : ''
	values.credit_suite_cue_name = csPresentation ? csTransport.cueName || '' : ''
	values.credit_suite_cue_index =
		csPresentation && Number.isInteger(csTransport.cueIndex) && csTransport.cueIndex >= 0
			? String(csTransport.cueIndex + 1)
			: ''
	values.credit_suite_cue_count = csPresentation && csTransport.cueCount != null ? String(csTransport.cueCount) : ''
	values.credit_suite_next_cue_id = csPresentation ? csTransport.nextCueId || '' : ''
	values.credit_suite_next_cue_name = csPresentation ? csTransport.nextCueName || '' : ''
	values.credit_suite_pending_cue_id = csPresentation ? csTransport.pendingCueId || '' : ''
	values.credit_suite_manual_hold = csPresentation ? yn(Boolean(csTransport.manualHold)) : ''
	values.credit_suite_phase = csPresentation ? csTransport.phase || '' : ''
	values.credit_suite_build_index =
		csPresentation && csTransport.buildIndex != null ? String(csTransport.buildIndex) : ''
	values.credit_suite_build_count =
		csPresentation && csTransport.buildCount != null ? String(csTransport.buildCount) : ''
	values.credit_suite_remaining_builds =
		csPresentation && csTransport.remainingBuilds != null ? String(csTransport.remainingBuilds) : ''
	values.credit_suite_recording = csPresentation ? yn(Boolean(csTransport.recording)) : ''
	values.credit_suite_program_revision =
		csPresentation && csTransport.programRevision != null ? String(csTransport.programRevision) : ''

	const op = self.state.operator
	const opActive = (op?.profiles || []).find((p) => p.id === op?.activeProfileId) || null
	values.operator_profile_id = op?.activeProfileId || ''
	values.operator_profile = opActive?.name || ''
	values.operator_runbooks_count = String((op?.runbooks || []).length)

	const mb = self.state.multiplayerBingo?.session
	const mbCards = Array.isArray(mb?.cards) ? mb.cards : []
	const mbFocused = mb?.focusedCardId ? mbCards.find((c) => c.id === mb.focusedCardId) : null
	const mbPendingCount = Array.isArray(mb?.pendingCalls)
		? mb.pendingCalls.length
		: mb?.pendingCalls && typeof mb.pendingCalls === 'object'
			? Object.keys(mb.pendingCalls).length
			: Number(mb?.pendingCount) || 0
	values.multiplayer_bingo_players = String(mbCards.length)
	values.multiplayer_bingo_locked = yn(Boolean(mb?.locked))
	values.multiplayer_bingo_hidden = yn(Boolean(mb?.hidden))
	values.multiplayer_bingo_focused = mbFocused?.playerName || mbFocused?.name || ''
	values.multiplayer_bingo_winners = String(
		mbCards.filter((c) => Boolean(c.hasBingo || (c.bingos && c.bingos.length))).length,
	)
	values.mp_bingo_four_corners = yn(Boolean(mb?.fourCorners))
	values.mp_bingo_confirm_calls = yn(Boolean(mb?.confirmCalls))
	values.mp_bingo_pending_count = String(mbPendingCount)

	for (const set of self.state.variableSets || []) {
		const prefix = setPrefix(set.id)
		values[`${prefix}_rotation`] = set.rotation?.enabled ? 'on' : 'off'
		values[`${prefix}_rotation_entry`] = entryLabel(set, set.rotation?.entryId)
		values[`${prefix}_active`] = entryLabel(set, set.slotsCount > 0 ? set.slots?.[0] : set.activeEntry)
		for (let i = 0; i < set.slotsCount; i++) values[`${prefix}_slot${i + 1}`] = entryLabel(set, set.slots?.[i])
	}

	const broadcastState = self.state.broadcastState || {}
	for (const { display, kind, slug: s } of liveDisplayEntries(self.state.variableDisplays)) {
		const live = broadcastState[display.id] || {}
		if (kind === 'score-bug') {
			const sb = display.scoreBug || {}
			values[`display_${s}_score_a`] = String(live.scoreA ?? sb.sideA?.score ?? 0)
			values[`display_${s}_score_b`] = String(live.scoreB ?? sb.sideB?.score ?? 0)
			values[`display_${s}_series_a`] = String(live.seriesA ?? sb.sideA?.series ?? 0)
			values[`display_${s}_series_b`] = String(live.seriesB ?? sb.sideB?.series ?? 0)
			values[`display_${s}_round`] = String(live.roundLabel ?? sb.roundLabel ?? '')
		} else if (kind === 'clock') {
			values[`display_${s}_visible`] = yn(live.visible !== false)
			values[`display_${s}_mode`] = String(live.mode || display.clock?.mode || 'digital')
		} else if (kind === 'lower-third' || kind === 'quote-card' || kind === 'status-bug') {
			values[`display_${s}_visible`] = yn(live.visible !== false)
			values[`display_${s}_index`] = String((Number(live.index) || 0) + 1)
		} else if (kind === 'splits' || kind === 'timeline') {
			values[`display_${s}_index`] = String((Number(live.activeIndex) || 0) + 1)
		}
	}

	// Dynamic variables can be added, removed or renamed at runtime
	const keys = Object.keys(values).sort().join(',')
	const customVariableShape = JSON.stringify((st?.customVars || []).map((v) => [v.name, v.key || v.name]))
	if (
		keys !== self.valueKeys ||
		setShape(self.state.variableSets) !== self.variableSetShape ||
		customVariableShape !== self.customVariableShape ||
		obsSlotShape(self.state.obsLayout?.sourceSlots) !== self.obsSlotShape ||
		obsLayoutSceneShape(self.state.obsLayout) !== self.obsLayoutSceneShape ||
		liveDisplayShape(self.state.variableDisplays) !== self.liveDisplayShape
	) {
		self.valueKeys = keys
		defineVariables(self)
	}
	self.setVariableValues(values)
}

module.exports = { defineVariables, updateVariables, slug }
