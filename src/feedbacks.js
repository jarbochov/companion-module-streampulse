const timerChoices = (self) => {
	const list = Object.values(self.state.timers).map((t) => ({ id: t.id, label: t.label || t.id }))
	return list.length ? list : [{ id: '', label: '(no timers found)' }]
}
const goalChoices = (self) => {
	const list = self.state.goals.map((g) => ({ id: g.id, label: g.title || g.id }))
	return list.length ? list : [{ id: '', label: '(no goals found)' }]
}

const GREEN = 0x00aa00
const RED = 0xcc0000
const AMBER = 0xcc8800
const BLUE = 0x1a73e8
const WHITE = 0xffffff
const { obsConnectionStatus, communityInsightsStatus } = require('./api')
const { stateOption, sourceOption, stateNameOption, sourceStateActive, sourceStateActiveByName } = require('./source-states')
const { setOption, setEntryPickerOptions, resolveSetEntrySelection } = require('./variable-sets')
const {
	profileChoices: obsProfileChoices,
	sourceChoices: obsSourceChoices,
	layoutSourceChoices: obsLayoutSourceChoices,
	sceneChoices: obsSceneChoices,
	layoutPickerOptions: obsLayoutPickerOptions,
	resolveLayoutSelection: resolveObsLayoutSelection,
	slotSourcePickerOptions: obsSlotSourcePickerOptions,
	resolveSlotSourceSelection: resolveObsSlotSourceSelection,
	poolSourcePickerOptions: obsPoolSourcePickerOptions,
	resolvePoolSourceSelection: resolveObsPoolSourceSelection,
	slotPresetChoices: obsSlotPresetChoices,
	slotOnlyChoices: obsSlotOnlyChoices,
	sceneAudioRuleChoices: obsSceneAudioRuleChoices,
	framingPresetPickerOptions: obsFramingPresetPickerOptions,
	resolveFramingPresetSelection: resolveObsFramingPresetSelection,
} = require('./actions/obs-studios')
const {
	carouselDisplayChoices,
	liveVisibleDisplayChoices,
	statusBugDisplayChoices,
} = require('./actions/displays')
const {
	projectChoices: creditSuiteProjectChoices,
	slideChoices: creditSuiteSlideChoices,
} = require('./actions/credit-suite')
const { operatorProfileChoices } = require('./actions/operator')
const {
	PROFILE_FIELDS,
	VISIBILITY_FIELDS,
	speakerChoices,
	findSpeaker,
	speakerFieldValue,
	speakerFieldVisible,
} = require('./speakers')

const {
	overlayChoices,
	pagedOverlayChoices,
	pagePickerOptions,
	resolvePageSelection,
	slideshowChoices,
	findSlideshow,
} = require('./choices')

module.exports = async function (self) {
	self.setFeedbackDefinitions({
		variable_set_rotating: {
			name: 'Variable Set: rotation enabled',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [setOption(self)],
			callback: ({ options }) =>
				!!(self.state.variableSets || []).find((set) => set.id === options.set)?.rotation?.enabled,
		},
		variable_set_entry_active: {
			name: 'Variable Set: entry active',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				setOption(self),
				...setEntryPickerOptions(self, {
					label: 'Entry',
					manualLabel: 'Manual entry ID or label override (optional)',
				}),
				{
					id: 'source',
					type: 'dropdown',
					label: 'Match',
					default: 'any',
					choices: [
						{ id: 'any', label: 'Any active entry, slot or rotation' },
						{ id: 'active', label: 'Slotless active entry' },
						{ id: 'slots', label: 'Any slot' },
						{ id: 'rotation', label: 'Rotation entry' },
					],
				},
			],
			callback: ({ options }) => {
				const set = (self.state.variableSets || []).find((item) => item.id === options.set)
				const target = resolveSetEntrySelection(options).toLowerCase()
				if (!set || !target) return false
				const entry = (set.roster || []).find(
					(item) => String(item.id).toLowerCase() === target || String(item.label || '').toLowerCase() === target,
				)
				if (!entry) return false
				const source = options.source || 'any'
				return Boolean(
					((source === 'any' || source === 'active') && set.activeEntry === entry.id) ||
					((source === 'any' || source === 'slots') && (set.slots || []).includes(entry.id)) ||
					((source === 'any' || source === 'rotation') && set.rotation?.entryId === entry.id),
				)
			},
		},
		community_insights_status: {
			name: 'Community: insights indexing status',
			type: 'boolean',
			defaultStyle: { bgcolor: BLUE, color: WHITE },
			options: [
				{
					id: 'status',
					type: 'dropdown',
					label: 'Status',
					choices: ['off', 'scanning', 'ready', 'error', 'unavailable'].map((status) => ({
						id: status,
						label: status[0].toUpperCase() + status.slice(1),
					})),
					default: 'ready',
				},
			],
			callback: ({ options }) =>
				communityInsightsStatus(self.state.online === false ? null : self.state.communityInsights) === options.status,
		},
		obs_source_state_active: {
			name: 'OBS Layout: source state active',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [stateOption(self.state.obsSourceStates, 'id', 'Source state')],
			callback: ({ options }) => sourceStateActive(self, options.id),
		},
		obs_source_state_active_by_name: {
			name: 'OBS Layout: source state active on live scene',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				sourceOption(self.state.obsSourceStates),
				stateNameOption(self.state.obsSourceStates, 'name', 'State name'),
			],
			callback: ({ options }) => sourceStateActiveByName(self, options.source, options.name),
		},
		obs_connected: {
			name: 'OBS: connected',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [],
			callback: () => self.state.online !== false && !!self.state.status?.obs?.connected,
		},
		obs_connecting: {
			name: 'OBS: connecting',
			type: 'boolean',
			defaultStyle: { bgcolor: AMBER, color: WHITE },
			options: [],
			callback: () => self.state.online !== false && !!self.state.status?.obs?.connecting,
		},
		obs_status: {
			name: 'OBS: connection status',
			type: 'boolean',
			defaultStyle: { bgcolor: AMBER, color: WHITE },
			options: [
				{
					id: 'status',
					type: 'dropdown',
					label: 'Status',
					choices: ['connected', 'connecting', 'disconnected', 'disabled', 'error', 'unavailable'].map((status) => ({
						id: status,
						label: status[0].toUpperCase() + status.slice(1),
					})),
					default: 'connected',
				},
			],
			callback: ({ options }) =>
				obsConnectionStatus(self.state.online === false ? null : self.state.status?.obs) === options.status,
		},
		obs_scene_sync: {
			name: 'OBS: Scene Sync enabled',
			type: 'boolean',
			description: 'Scene Sync is optional; speaker badges can use OBS audio without it.',
			defaultStyle: { bgcolor: BLUE, color: WHITE },
			options: [{ id: 'enabled', type: 'checkbox', label: 'Enabled', default: true }],
			callback: ({ options }) => {
				const obs = self.state.status?.obs
				return self.state.online !== false && !!obs && obs.sceneSyncEnabled === options.enabled
			},
		},
		obs_border_active_profile: {
			name: 'OBS Border: active default profile',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				{
					id: 'profile',
					type: 'dropdown',
					label: 'Profile',
					choices: obsProfileChoices(self.state.obsBorders),
					default: obsProfileChoices(self.state.obsBorders)[0].id,
				},
			],
			callback: ({ options }) =>
				self.state.online !== false && !!options.profile && self.state.obsBorders?.activeProfileId === options.profile,
		},
		obs_border_source_standby: {
			name: 'OBS Border: source standby (video block) active',
			type: 'boolean',
			defaultStyle: { bgcolor: RED, color: WHITE },
			options: [
				{
					id: 'source',
					type: 'dropdown',
					label: 'OBS source',
					choices: obsSourceChoices(self.state.obsBorders, 'none').length
						? obsSourceChoices(self.state.obsBorders, 'none')
						: [{ id: '', label: '(no OBS sources found)' }],
					default: obsSourceChoices(self.state.obsBorders, 'none')[0]?.id || '',
				},
				{
					id: 'scene',
					type: 'dropdown',
					label: 'Scene override (optional)',
					choices: [{ id: '', label: '(Default / any scene)' }, ...obsSceneChoices(self.state.obsBorders, 'none')],
					default: '',
					allowCustom: true,
				},
			],
			callback: ({ options }) => {
				if (self.state.online === false || !options.source) return false
				const ob = self.state.obsBorders || {}
				const src = String(options.source || '').trim()
				const scn = String(options.scene || '').trim()
				const bgCfg = ob.sourceBackgrounds?.[src]
				if (scn && bgCfg?.sceneOverrides?.[scn]?.standby !== undefined && bgCfg.sceneOverrides[scn].standby !== null) {
					return Boolean(bgCfg.sceneOverrides[scn].standby)
				}
				if (bgCfg && bgCfg.standby !== undefined && bgCfg.standby !== null) {
					return Boolean(bgCfg.standby)
				}
				const assign = ob.assignments?.[src]
				const pid = (scn && assign?.sceneOverrides?.[scn]) || assign?.defaultProfileId || ob.activeProfileId || ''
				if (!pid || pid === 'none') return false
				const prof = (ob.profiles || []).find((p) => p.id === pid)
				return Boolean(prof?.background?.standby)
			},
		},
		obs_pattern_active_profile: {
			name: 'OBS Pattern: active default profile',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				{
					id: 'profile',
					type: 'dropdown',
					label: 'Profile',
					choices: obsProfileChoices(self.state.obsPatterns),
					default: obsProfileChoices(self.state.obsPatterns)[0].id,
				},
			],
			callback: ({ options }) =>
				self.state.online !== false && !!options.profile && self.state.obsPatterns?.activeProfileId === options.profile,
		},
		obs_source_slot_active: {
			name: 'OBS Layout: Source Slot active input',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: obsSlotSourcePickerOptions(self.state.obsLayout),
			callback: ({ options }) => {
				if (self.state.online === false) return false
				const resolved = resolveObsSlotSourceSelection(options)
				if (!resolved || !resolved.slotId) return false
				const slot = (self.state.obsLayout?.sourceSlots || []).find((s) => s.id === resolved.slotId)
				if (!slot) return false
				if (resolved.sourceName !== '') return String(slot.selectedSource || '') === resolved.sourceName
				return String(slot.selectedSource || '') === '' && (slot.emptyMode || 'hidden') === resolved.emptyMode
			},
		},
		obs_source_pool_input_enabled: {
			name: 'OBS Layout: Source pool input enabled / disabled',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				...obsPoolSourcePickerOptions(self.state.obsLayout),
				{
					id: 'state',
					type: 'dropdown',
					label: 'Match when input is',
					choices: [
						{ id: 'enabled', label: 'Enabled' },
						{ id: 'disabled', label: 'Disabled' },
					],
					default: 'enabled',
				},
			],
			callback: ({ options }) => {
				if (self.state.online === false) return false
				const resolved = resolveObsPoolSourceSelection(options)
				if (!resolved) return false
				const pool = (self.state.obsLayout?.sourcePools || []).find((p) => p.id === resolved.poolId)
				const src = (pool?.sources || []).find((s) => s.sourceName === resolved.sourceName)
				if (!src) return false
				const isDisabled = Boolean(src.disabled)
				return options.state === 'disabled' ? isDisabled : !isDisabled
			},
		},
		obs_source_slot_audio_muted: {
			name: 'OBS Layout: Source slot audio muted',
			type: 'boolean',
			defaultStyle: { bgcolor: RED, color: WHITE },
			options: [
				{
					id: 'slot',
					type: 'dropdown',
					label: 'Source Slot',
					choices: obsSlotOnlyChoices(self.state.obsLayout),
					default: obsSlotOnlyChoices(self.state.obsLayout)[0].id,
				},
			],
			callback: ({ options }) => {
				if (self.state.online === false || !options.slot) return false
				const slot = (self.state.obsLayout?.sourceSlots || []).find((s) => s.id === options.slot)
				return Boolean(slot?.audioMuted)
			},
		},
		obs_scene_audio_rule_enabled: {
			name: 'OBS Layout: Standalone scene audio rule enabled',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				{
					id: 'rule',
					type: 'dropdown',
					label: 'Scene Audio Rule',
					choices: obsSceneAudioRuleChoices(self.state.obsLayout),
					default: obsSceneAudioRuleChoices(self.state.obsLayout)[0].id,
				},
			],
			callback: ({ options }) => {
				if (self.state.online === false || !options.rule) return false
				const rule = (self.state.obsLayout?.sceneAudioRules || []).find((r) => r.id === options.rule)
				return Boolean(rule && rule.enabled !== false)
			},
		},
		obs_source_slot_mode: {
			name: 'OBS Layout: Source Slot Hidden or Standby',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				{
					id: 'slot',
					type: 'dropdown',
					label: 'Source Slot',
					choices: obsSlotOnlyChoices(self.state.obsLayout),
					default: obsSlotOnlyChoices(self.state.obsLayout)[0].id,
				},
				{
					id: 'mode',
					type: 'dropdown',
					label: 'Mode',
					choices: [
						{ id: 'hidden', label: 'Hidden' },
						{ id: 'standby', label: 'Standby' },
					],
					default: 'hidden',
				},
			],
			callback: ({ options }) => {
				if (self.state.online === false) return false
				const slot = (self.state.obsLayout?.sourceSlots || []).find((s) => s.id === options.slot)
				return Boolean(slot && !slot.selectedSource && (slot.emptyMode || 'hidden') === options.mode)
			},
		},
		obs_layout_active: {
			name: 'OBS Layout: Saved layout active',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				...obsLayoutPickerOptions(self.state.obsLayout),
				{
					id: 'requireProgramScene',
					type: 'checkbox',
					label: 'Only when its OBS scene is live on Program',
					default: false,
				},
			],
			callback: ({ options }) => {
				const layoutId = resolveObsLayoutSelection(options)
				if (self.state.online === false || !layoutId) return false
				const activeByScene = self.state.obsLayout?.activeLayoutsByScene || {}
				const layout = (self.state.obsLayout?.layouts || []).find((l) => l.id === layoutId)
				let matchedScene = ''
				if (layout?.sceneName) {
					if (activeByScene[layout.sceneName]?.id !== layout.id) return false
					matchedScene = layout.sceneName
				} else {
					const entry = Object.entries(activeByScene).find(([, val]) => val?.id === layoutId)
					if (!entry) return false
					matchedScene = entry[0]
				}
				if (options.requireProgramScene) {
					const programScene =
						self.state.status?.obs?.currentProgramScene || self.state.obsLayout?.currentProgramScene || ''
					return Boolean(programScene && programScene === matchedScene)
				}
				return true
			},
		},
		obs_slot_preset_active: {
			name: 'OBS Layout: Slot routing preset active',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				{
					id: 'preset',
					type: 'dropdown',
					label: 'Slot Routing Preset',
					choices: obsSlotPresetChoices(self.state.obsLayout),
					default: obsSlotPresetChoices(self.state.obsLayout)[0].id,
				},
			],
			callback: ({ options }) => {
				if (self.state.online === false || !options.preset) return false
				const preset = (self.state.obsLayout?.sourceSlotPresets || []).find((p) => p.id === options.preset)
				const assignments = Array.isArray(preset?.assignments) ? preset.assignments : []
				if (!assignments.length) return false
				const slots = self.state.obsLayout?.sourceSlots || []
				return assignments.every((entry) => {
					const slot = slots.find((s) => s.id === entry.slotId)
					return Boolean(
						slot &&
						String(slot.selectedSource || '') === String(entry.sourceName || '') &&
						(slot.selectedSource || (slot.emptyMode || 'hidden') === (entry.emptyMode || 'hidden')),
					)
				})
			},
		},
		obs_framing_preset_active: {
			name: 'OBS Layout: Framing preset active',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				...obsFramingPresetPickerOptions(self.state.obsLayout),
				{
					id: 'sourceName',
					type: 'dropdown',
					label: 'Target OBS source override (optional; blank = preset default)',
					choices: [{ id: '', label: '(Preset default source)' }, ...obsLayoutSourceChoices(self.state)],
					default: '',
					allowCustom: true,
				},
			],
			callback: ({ options }) => {
				const presetId = resolveObsFramingPresetSelection(options)
				if (self.state.online === false || !presetId) return false
				const preset = (self.state.obsLayout?.framingPresets || []).find((p) => p.id === presetId)
				if (!preset) return false
				const targetSource = String(options.sourceName || '').trim() || preset.sourceName
				if (!targetSource) return false
				const cur = self.state.obsLayout?.sources?.[targetSource]
				if (!cur) return false
				return (
					(cur.ratio || 'native') === (preset.ratio || 'native') &&
					(cur.cropLeft || 0) === (preset.cropLeft || 0) &&
					(cur.cropRight || 0) === (preset.cropRight || 0) &&
					(cur.cropTop || 0) === (preset.cropTop || 0) &&
					(cur.cropBottom || 0) === (preset.cropBottom || 0) &&
					(cur.rotation || 0) === (preset.rotation || 0) &&
					Boolean(cur.flipH) === Boolean(preset.flipH) &&
					Boolean(cur.flipV) === Boolean(preset.flipV)
				)
			},
		},
		speaker_visibility: {
			name: 'Speaker Badge: detail visible / enabled',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				{
					id: 'speaker',
					type: 'dropdown',
					label: 'Speaker badge',
					choices: speakerChoices(self),
					default: speakerChoices(self)[0].id,
				},
				{ id: 'field', type: 'dropdown', label: 'Detail', choices: VISIBILITY_FIELDS, default: 'showAvatar' },
			],
			callback: ({ options }) => {
				const entry = findSpeaker(self, options.speaker)
				return (
					!!entry &&
					VISIBILITY_FIELDS.some((field) => field.id === options.field) &&
					speakerFieldVisible(entry, options.field)
				)
			},
		},
		speaker_identity: {
			name: 'Speaker Badge: profile field matches',
			type: 'boolean',
			defaultStyle: { bgcolor: BLUE, color: WHITE },
			options: [
				{
					id: 'speaker',
					type: 'dropdown',
					label: 'Speaker badge',
					choices: speakerChoices(self),
					default: speakerChoices(self)[0].id,
				},
				{ id: 'field', type: 'dropdown', label: 'Profile field', choices: PROFILE_FIELDS, default: 'name' },
				{ id: 'value', type: 'textinput', label: 'Exact value', default: '' },
			],
			callback: ({ options }) => {
				const entry = findSpeaker(self, options.speaker)
				return (
					!!entry &&
					PROFILE_FIELDS.some((field) => field.id === options.field) &&
					String(speakerFieldValue(entry, options.field) ?? '') === String(options.value ?? '')
				)
			},
		},
		chat_command_used: {
			name: 'Chat bot: command or trigger just used',
			type: 'boolean',
			description:
				'True for a few seconds after the command (name without the prefix, e.g. lurk) or trigger is used in chat',
			defaultStyle: { bgcolor: AMBER, color: WHITE },
			options: [
				{
					id: 'name',
					type: 'dropdown',
					label: 'Command, trigger or timed message',
					default: '',
					allowCustom: true,
					choices:
						self.state.chatChoices && self.state.chatChoices.length
							? self.state.chatChoices
							: [{ id: '', label: '(none found)' }],
				},
				{ id: 'seconds', type: 'number', label: 'Stay lit (seconds)', default: 5, min: 1, max: 10 },
			],
			callback: (f) => {
				const at = (self.state.chatHits || {})[String(f.options.name).trim().replace(/^!/, '').toLowerCase()]
				return !!at && Date.now() - at < f.options.seconds * 1000
			},
		},
		chat_bot_on: {
			name: 'Chat bot: enabled',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [],
			callback: () => !!self.state.chatEnabled,
		},
		server_online: {
			name: 'StreamPulse: server running',
			type: 'boolean',
			description:
				'True while StreamPulse answers on the configured host and port (use Invert to show when it is down)',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [],
			callback: () => !!self.state.online,
		},
		timer_state: {
			name: 'Timer: state',
			type: 'boolean',
			description: 'True while the timer is in the chosen state',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				{
					id: 'timer',
					type: 'dropdown',
					label: 'Timer',
					choices: timerChoices(self),
					default: timerChoices(self)[0].id,
				},
				{
					id: 'state',
					type: 'dropdown',
					label: 'State',
					choices: [
						{ id: 'running', label: 'Running' },
						{ id: 'paused', label: 'Paused' },
						{ id: 'idle', label: 'Idle' },
						{ id: 'completed', label: 'Completed' },
					],
					default: 'running',
				},
			],
			callback: ({ options }) => {
				const t = self.state.timers[options.timer]
				return !!t && t.state === options.state
			},
		},
		session_live: {
			name: 'Stream: live on Twitch',
			type: 'boolean',
			defaultStyle: { bgcolor: RED, color: WHITE },
			options: [],
			callback: () => !!(self.state.status && self.state.status.viewers && self.state.status.viewers.live),
		},
		session_phase: {
			name: 'Session: phase',
			type: 'boolean',
			defaultStyle: { bgcolor: AMBER, color: WHITE },
			options: [
				{
					id: 'phase',
					type: 'dropdown',
					label: 'Phase',
					choices: [
						{ id: 'waiting', label: 'Waiting for stream' },
						{ id: 'active', label: 'Active' },
						{ id: 'ended', label: 'Ended' },
					],
					default: 'active',
				},
			],
			callback: ({ options }) => !!self.state.status && self.state.status.sessionPhase === options.phase,
		},
		goal_complete: {
			name: 'Goal: complete',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				{ id: 'goal', type: 'dropdown', label: 'Goal', choices: goalChoices(self), default: goalChoices(self)[0].id },
			],
			callback: ({ options }) => {
				const g = self.state.goals.find((x) => x.id === options.goal)
				return !!g && !!g.complete
			},
		},
		goal_enabled: {
			name: 'Goal: enabled',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				{ id: 'goal', type: 'dropdown', label: 'Goal', choices: goalChoices(self), default: goalChoices(self)[0].id },
			],
			callback: ({ options }) => {
				const g = self.state.goals.find((x) => x.id === options.goal)
				return !!g && g.enabled !== false
			},
		},
		page_enabled: {
			name: 'Overlay page: enabled',
			type: 'boolean',
			description: 'True while the page is enabled in the rotation',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: pagePickerOptions(self),
			callback: ({ options }) => {
				const { overlay, page } = resolvePageSelection(options)
				const p = self.state.pages[overlay]?.pages.find((x) => x.id === page)
				return !!p && p.enabled !== false
			},
		},
		page_current: {
			name: 'Overlay page: currently showing',
			type: 'boolean',
			defaultStyle: { bgcolor: RED, color: WHITE },
			options: pagePickerOptions(self),
			callback: ({ options }) => {
				const { overlay, page } = resolvePageSelection(options)
				return self.state.pages[overlay]?.page === page
			},
		},
		page_auto: {
			name: 'Overlay page: auto-advance on',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				{
					id: 'overlay',
					type: 'dropdown',
					label: 'Overlay',
					choices: pagedOverlayChoices(self),
					default: pagedOverlayChoices(self)[0].id,
				},
			],
			callback: ({ options }) => !!self.state.pages[options.overlay]?.auto,
		},
		slideshow_playing: {
			name: 'Slideshow: playing',
			type: 'boolean',
			description: 'True while the slideshow is auto-advancing. Needs the overlay open in OBS or a browser.',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				{
					id: 'show',
					type: 'dropdown',
					label: 'Slideshow',
					choices: slideshowChoices(self),
					default: slideshowChoices(self)[0].id,
				},
			],
			callback: ({ options }) => {
				const s = findSlideshow(self, options.show)
				return !!s && s.live && !s.paused
			},
		},
		slideshow_paused: {
			name: 'Slideshow: paused',
			type: 'boolean',
			defaultStyle: { bgcolor: AMBER, color: WHITE },
			options: [
				{
					id: 'show',
					type: 'dropdown',
					label: 'Slideshow',
					choices: slideshowChoices(self),
					default: slideshowChoices(self)[0].id,
				},
			],
			callback: ({ options }) => {
				const s = findSlideshow(self, options.show)
				return !!s && s.live && !!s.paused
			},
		},
		slideshow_live: {
			name: 'Slideshow: overlay is open',
			type: 'boolean',
			description: 'True when an overlay page showing this slideshow is connected',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				{
					id: 'show',
					type: 'dropdown',
					label: 'Slideshow',
					choices: slideshowChoices(self),
					default: slideshowChoices(self)[0].id,
				},
			],
			callback: ({ options }) => !!findSlideshow(self, options.show)?.live,
		},
		overlay_shown: {
			name: 'Overlay: shown',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				{
					id: 'overlay',
					type: 'dropdown',
					label: 'Overlay',
					choices: overlayChoices(self),
					default: overlayChoices(self)[0].id,
				},
			],
			callback: ({ options }) => {
				const o = (self.state.overlayVisibility || []).find((x) => x.key === options.overlay)
				return !!o && o.visible
			},
		},
		music_overlay_visible: {
			name: 'Music overlay: visible',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [],
			callback: () => self.state.musicOverlayVisible !== false,
		},
		alerts_paused: {
			name: 'Alerts: queue paused',
			type: 'boolean',
			defaultStyle: { bgcolor: AMBER, color: WHITE },
			options: [],
			callback: () => !!(self.state.alerts && self.state.alerts.paused),
		},
		alerts_muted: {
			name: 'Alerts: display muted',
			type: 'boolean',
			defaultStyle: { bgcolor: AMBER, color: WHITE },
			options: [],
			callback: () => !!(self.state.alerts && self.state.alerts.muted),
		},
		music_playing: {
			name: 'Music: playing',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [],
			callback: () => !!(self.state.status && self.state.status.music && self.state.status.music.state === 'playing'),
		},
		matchup_clock_running: {
			name: 'Versus: clock running',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [],
			callback: () => !!(self.state.matchup && self.state.matchup.clock && self.state.matchup.clock.isRunning),
		},
		matchup_runner_finished: {
			name: 'Versus: runner finished',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				{
					id: 'runner',
					type: 'dropdown',
					label: 'Runner',
					choices: [
						{ id: 0, label: 'Runner 1' },
						{ id: 1, label: 'Runner 2' },
						{ id: 2, label: 'Runner 3' },
						{ id: 3, label: 'Runner 4' },
					],
					default: 0,
				},
			],
			callback: ({ options }) => {
				const c = self.state.matchup && self.state.matchup.competitors && self.state.matchup.competitors[options.runner]
				return !!(c && c.timer && c.timer.finished)
			},
		},
		matchup_win_ready: {
			name: 'Versus: win requirement met',
			type: 'boolean',
			description: 'True when any competitor has reached the match target score',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [],
			callback: () => {
				const mu = self.state.matchup
				if (!mu || mu.format === 'points') return false
				const target = Number(mu.targetScore) || 0
				if (target <= 0) return false
				return (mu.competitors || []).some((c) => (Number(c.score) || 0) >= target)
			},
		},
		poll_active: {
			name: 'Polls: poll actively running',
			type: 'boolean',
			description: 'True while an audience poll is open for voting',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [],
			callback: () => {
				const p = self.state.poll || (self.state.status && self.state.status.poll)
				return !!(p && (p.status === 'ACTIVE' || p.status === 'active' || p.active))
			},
		},
		tournament_active: {
			name: 'Tournament: bracket in progress',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [],
			callback: () => {
				const tr = self.state.tournament || self.state.pollTournament
				const st = tr && String(tr.status || '').toUpperCase()
				return st === 'ACTIVE' || st === 'IN_PROGRESS' || st === 'READY'
			},
		},
		tournament_win_ready: {
			name: 'Tournament: active match win requirement met (ready to advance)',
			type: 'boolean',
			description: 'True when an entrant in the active match has reached targetScore and is ready to advance',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [],
			callback: () => {
				const tr = self.state.tournament
				if (!tr || tr.scoringType === 'points' || tr.scoreFormat === 'points') return false
				const matches = Array.isArray(tr.matches) ? tr.matches : []
				const eName = (e) => (e && typeof e === 'object' ? e.name || '' : String(e || ''))
				const eScore = (m, idx) => {
					const e = idx === 0 ? m && m.entrant1 : m && m.entrant2
					if (e && typeof e === 'object' && e.score !== undefined) return Number(e.score) || 0
					if (m && Array.isArray(m.scores) && m.scores[idx] !== undefined) return Number(m.scores[idx]) || 0
					return Number(idx === 0 ? m && m.score1 : m && m.score2) || 0
				}
				const active =
					(tr.activeMatchId && matches.find((m) => m.id === tr.activeMatchId)) ||
					matches.find(
						(m) =>
							!m.isBye &&
							m.status !== 'COMPLETED' &&
							m.status !== 'completed' &&
							eName(m.entrant1) &&
							eName(m.entrant1) !== 'TBD' &&
							eName(m.entrant2) &&
							eName(m.entrant2) !== 'TBD',
					)
				if (!active || active.status === 'COMPLETED' || active.status === 'completed') return false
				if (active.pendingWinner) return true
				const target = Number(active.targetScore || tr.targetScore) || 0
				if (target <= 0) return false
				return eScore(active, 0) >= target || eScore(active, 1) >= target
			},
		},
		randomizer_spinning: {
			name: 'Randomizer: actively spinning',
			type: 'boolean',
			description: 'True while the randomizer wheel or roller is actively spinning on stream',
			defaultStyle: { bgcolor: AMBER, color: WHITE },
			options: [],
			callback: () => !!self.state.randomizerSpinning,
		},
		tournament_focus_active: {
			name: 'Tournament: live camera focus mode active',
			type: 'boolean',
			description: 'True when the overlay camera focus mode is enabled',
			defaultStyle: { bgcolor: BLUE, color: WHITE },
			options: [
				{
					id: 'target',
					type: 'dropdown',
					label: 'Target Overlay',
					choices: [
						{ id: 'either', label: 'Either (Versus or Poll)' },
						{ id: 'versus', label: 'Versus Tournament' },
						{ id: 'poll', label: 'Audience Poll Tournament' },
					],
					default: 'either',
				},
			],
			callback: ({ options }) => {
				const vt = self.state.tournament
				const pt = self.state.pollTournament
				const vFocus = Boolean(vt?.viewSettings?.focus)
				const pFocus = Boolean(pt?.viewSettings?.focus)
				if (options.target === 'versus') return vFocus
				if (options.target === 'poll') return pFocus
				return vFocus || pFocus
			},
		},
		tournament_bracket_section: {
			name: 'Tournament: bracket section active',
			type: 'boolean',
			description: 'True when the overlay is displaying the specified bracket section',
			defaultStyle: { bgcolor: BLUE, color: WHITE },
			options: [
				{
					id: 'target',
					type: 'dropdown',
					label: 'Target Overlay',
					choices: [
						{ id: 'versus', label: 'Versus Tournament' },
						{ id: 'poll', label: 'Audience Poll Tournament' },
					],
					default: 'versus',
				},
				{
					id: 'section',
					type: 'dropdown',
					label: 'Section',
					choices: [
						{ id: 'all', label: 'All Sections' },
						{ id: 'winners', label: 'Winners Bracket' },
						{ id: 'losers', label: 'Losers Bracket' },
						{ id: 'finals', label: 'Grand Finals' },
					],
					default: 'winners',
				},
			],
			callback: ({ options }) => {
				const t = options.target === 'poll' ? self.state.pollTournament : self.state.tournament
				const curSection = (t?.viewSettings?.bracket || 'all').toLowerCase()
				return curSection === options.section
			},
		},
		tier_voting_active: {
			name: 'Tier Maker: voting actively running',
			type: 'boolean',
			description: 'True while a tier list item vote is currently open for chat votes',
			defaultStyle: { bgcolor: BLUE, color: WHITE },
			options: [],
			callback: () => {
				const vote = self.state.tierList?.activeVote || self.state.status?.tierList?.activeVote
				return Boolean(vote && (vote.status === 'ACTIVE' || !vote.status))
			},
		},
		tier_vote_locked: {
			name: 'Tier Maker: voting locked (ready to place)',
			type: 'boolean',
			description: 'True when voting is closed and locked awaiting Lock & Place',
			defaultStyle: { bgcolor: AMBER, color: WHITE },
			options: [],
			callback: () => {
				const vote = self.state.tierList?.activeVote || self.state.status?.tierList?.activeVote
				return Boolean(vote && vote.status === 'LOCKED')
			},
		},
		tier_consensus_tier: {
			name: 'Tier Maker: consensus matches tier',
			type: 'boolean',
			description: 'True when the leading audience consensus matches a specific tier label (e.g. S)',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				{
					id: 'tier',
					type: 'textinput',
					label: 'Tier label (e.g. S, A, B, C)',
					default: 'S',
				},
			],
			callback: ({ options }) => {
				const vote = self.state.tierList?.activeVote || self.state.status?.tierList?.activeVote
				const current = (vote?.consensus?.consensusTier?.label || '').trim().toLowerCase()
				const target = String(options.tier || '')
					.trim()
					.toLowerCase()
				return Boolean(current && target && current === target)
			},
		},
		tier_item_focused: {
			name: 'Tier Maker: item focused on overlay',
			type: 'boolean',
			description: 'True when any item (or a specific item) is currently focused on the Tier List board and OBS overlay',
			defaultStyle: { bgcolor: BLUE, color: WHITE },
			options: [
				{
					id: 'item',
					type: 'dropdown',
					label: 'Item',
					choices: [
						{ id: '', label: '(Any focused item)' },
						...((self.state.tierList?.items || []).map((it) => ({
							id: it.id,
							label: it.name || it.id,
						}))),
					],
					default: '',
				},
			],
			callback: ({ options }) => {
				const focusedId = self.state.tierList?.focusedItemId || self.state.status?.tierList?.focusedItemId || ''
				if (!focusedId) return false
				return !options.item || focusedId === options.item
			},
		},
		trivia_phase: {
			name: 'Trivia: phase status matches',
			type: 'boolean',
			description: 'True when trivia is in the specified phase (idle / question / reveal)',
			defaultStyle: { bgcolor: BLUE, color: WHITE },
			options: [
				{
					id: 'phase',
					type: 'dropdown',
					label: 'Phase',
					choices: [
						{ id: 'idle', label: 'Idle' },
						{ id: 'question', label: 'Question active / voting open' },
						{ id: 'reveal', label: 'Answer revealed / voting closed' },
					],
					default: 'question',
				},
			],
			callback: ({ options }) => {
				const tr = self.state.trivia || self.state.status?.trivia
				const curPhase = tr?.status || 'idle'
				return curPhase === options.phase
			},
		},
		trivia_unplayed_remaining: {
			name: 'Trivia: unplayed questions remaining in bank',
			type: 'boolean',
			description: 'True when at least one question in the bank has not yet been marked (Done)',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [],
			callback: () => {
				const tr = self.state.trivia || self.state.status?.trivia
				const unplayed = tr?.unplayedCount ?? (tr?.questions ? tr.questions.filter((q) => !q.done).length : 0)
				return unplayed > 0
			},
		},
		credit_suite_playing: {
			name: 'Credit Suite: actively playing',
			type: 'boolean',
			description: 'True while Credit Suite credits are actively rolling',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [],
			callback: () => self.state.online !== false && Boolean(self.state.creditSuite?.transport?.playing),
		},
		credit_suite_active_project: {
			name: 'Credit Suite: active project matches',
			type: 'boolean',
			description: 'True when the selected Credit Suite project is currently active',
			defaultStyle: { bgcolor: BLUE, color: WHITE },
			options: [
				{
					id: 'project',
					type: 'dropdown',
					label: 'Project',
					choices: creditSuiteProjectChoices(self.state.creditSuite, false),
					default: creditSuiteProjectChoices(self.state.creditSuite, false)[0].id,
				},
			],
			callback: ({ options }) =>
				self.state.online !== false && !!options.project && self.state.creditSuite?.activeProjectId === options.project,
		},
		credit_suite_cue_live: {
			name: 'Credit Suite: presentation slide is live',
			type: 'boolean',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				{
					id: 'slide',
					type: 'dropdown',
					label: 'Project / Slide',
					choices: creditSuiteSlideChoices(self.state.creditSuite),
					default: creditSuiteSlideChoices(self.state.creditSuite)[0].id,
				},
			],
			callback: ({ options }) => {
				let selected
				try {
					selected = JSON.parse(options.slide)
				} catch {
					return false
				}
				const transport = self.state.creditSuite?.transport
				return (
					self.state.online !== false &&
					transport?.mode === 'presentation' &&
					Array.isArray(selected) &&
					!!transport.cueId &&
					transport.projectId === selected[0] &&
					transport.cueId === selected[1]
				)
			},
		},
		credit_suite_cue_phase: {
			name: 'Credit Suite: presentation phase matches',
			type: 'boolean',
			defaultStyle: { bgcolor: BLUE, color: WHITE },
			options: [
				{
					id: 'phase',
					type: 'dropdown',
					label: 'Phase',
					choices: ['clear', 'entering', 'holding', 'paused'].map((id) => ({ id, label: id })),
					default: 'holding',
				},
			],
			callback: ({ options }) =>
				self.state.online !== false &&
				self.state.creditSuite?.transport?.mode === 'presentation' &&
				self.state.creditSuite.transport.phase === options.phase,
		},
		credit_suite_cue_recording: {
			name: 'Credit Suite: rehearsal recording',
			type: 'boolean',
			defaultStyle: { bgcolor: RED, color: WHITE },
			options: [],
			callback: () =>
				self.state.online !== false &&
				self.state.creditSuite?.transport?.mode === 'presentation' &&
				Boolean(self.state.creditSuite.transport.recording),
		},
		credit_suite_cue_hold: {
			name: 'Credit Suite: presentation manual hold',
			type: 'boolean',
			defaultStyle: { bgcolor: BLUE, color: WHITE },
			options: [],
			callback: () =>
				self.state.online !== false &&
				self.state.creditSuite?.transport?.mode === 'presentation' &&
				Boolean(self.state.creditSuite.transport.manualHold),
		},
		operator_profile_active: {
			name: 'Operator: active preset board matches',
			type: 'boolean',
			description: 'True when the selected Operator Mode preset board is currently active',
			defaultStyle: { bgcolor: BLUE, color: WHITE },
			options: [
				{
					id: 'profile',
					type: 'dropdown',
					label: 'Operator Preset',
					choices: operatorProfileChoices(self.state.operator),
					default: operatorProfileChoices(self.state.operator)[0].id,
				},
			],
			callback: ({ options }) =>
				self.state.online !== false && !!options.profile && self.state.operator?.activeProfileId === options.profile,
		},
		multiplayer_bingo_locked: {
			name: 'Multiplayer Bingo: player stamping locked',
			type: 'boolean',
			description: 'True when Multiplayer Bingo player stamping is locked by the host',
			defaultStyle: { bgcolor: AMBER, color: WHITE },
			options: [],
			callback: () => self.state.online !== false && Boolean(self.state.multiplayerBingo?.session?.locked),
		},
		multiplayer_bingo_hidden: {
			name: 'Multiplayer Bingo: overlay hidden',
			type: 'boolean',
			description: 'True when the Multiplayer Bingo OBS overlay is hidden',
			defaultStyle: { bgcolor: RED, color: WHITE },
			options: [],
			callback: () => self.state.online !== false && Boolean(self.state.multiplayerBingo?.session?.hidden),
		},
		mp_bingo_four_corners: {
			name: 'Multiplayer Bingo: Four Corners win mode enabled',
			type: 'boolean',
			description: 'True when Four Corners win mode is active on the Multiplayer Bingo board',
			defaultStyle: { bgcolor: BLUE, color: WHITE },
			options: [],
			callback: () => self.state.online !== false && Boolean(self.state.multiplayerBingo?.session?.fourCorners),
		},
		mp_bingo_confirm_calls: {
			name: 'Multiplayer Bingo: Host Confirm calls mode enabled',
			type: 'boolean',
			description: 'True when player cell calls require host confirmation before stamping',
			defaultStyle: { bgcolor: BLUE, color: WHITE },
			options: [],
			callback: () => self.state.online !== false && Boolean(self.state.multiplayerBingo?.session?.confirmCalls),
		},
		mp_bingo_pending_calls: {
			name: 'Multiplayer Bingo: pending player calls waiting',
			type: 'boolean',
			description: 'True when one or more player calls are awaiting host confirmation',
			defaultStyle: { bgcolor: AMBER, color: WHITE },
			options: [],
			callback: () => {
				if (self.state.online === false) return false
				const mb = self.state.multiplayerBingo?.session
				const count = Array.isArray(mb?.pendingCalls)
					? mb.pendingCalls.length
					: mb?.pendingCalls && typeof mb.pendingCalls === 'object'
						? Object.keys(mb.pendingCalls).length
						: Number(mb?.pendingCount) || 0
				return count > 0
			},
		},
		display_live_visible: {
			name: 'Display Library: broadcast display visible',
			type: 'boolean',
			description: 'True when a Lower-Third, Quote Card, Status Bug, or Clock display is currently shown',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [
				{
					id: 'display',
					type: 'dropdown',
					label: 'Broadcast Display',
					choices: liveVisibleDisplayChoices(self.state),
					default: liveVisibleDisplayChoices(self.state)[0].id,
				},
			],
			callback: ({ options }) => {
				if (self.state.online === false || !options.display) return false
				const st = self.state.broadcastState?.[options.display]
				return st ? st.visible !== false : true
			},
		},
		display_status_bug_index: {
			name: 'Display Library: status bug active state index',
			type: 'boolean',
			description: 'True when the selected Status Bug display is visible and on the chosen 0-based state index',
			defaultStyle: { bgcolor: BLUE, color: WHITE },
			options: [
				{
					id: 'display',
					type: 'dropdown',
					label: 'Status Bug Display',
					choices: statusBugDisplayChoices(self.state),
					default: statusBugDisplayChoices(self.state)[0].id,
				},
				{
					id: 'index',
					type: 'number',
					label: 'State index (0-based)',
					default: 0,
					min: 0,
					max: 49,
				},
			],
			callback: ({ options }) => {
				if (self.state.online === false || !options.display) return false
				const st = self.state.broadcastState?.[options.display]
				if (!st || st.visible === false) return false
				return Number(st.index || 0) === Number(options.index || 0)
			},
		},
		display_carousel_paused: {
			name: 'Display Library: carousel auto-play paused',
			type: 'boolean',
			description: 'True when a Showcase Carousel display has auto-play paused',
			defaultStyle: { bgcolor: AMBER, color: WHITE },
			options: [
				{
					id: 'display',
					type: 'dropdown',
					label: 'Carousel Display',
					choices: carouselDisplayChoices(self.state.carouselDisplays),
					default: carouselDisplayChoices(self.state.carouselDisplays)[0].id,
				},
			],
			callback: ({ options }) => {
				if (self.state.online === false || !options.display) return false
				return Boolean(self.state.carouselState?.[options.display]?.paused)
			},
		},
	})
}
