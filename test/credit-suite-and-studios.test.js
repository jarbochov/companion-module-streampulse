const assert = require('node:assert/strict')
const { test } = require('node:test')
const defineActions = require('../src/actions')
const defineFeedbacks = require('../src/feedbacks')
const definePresets = require('../src/presets')
const { defineVariables, updateVariables } = require('../src/variables')
const { choiceSignature } = require('../src/sync')
const { collect, jobsFor } = require('../src/sync')
const { StreamPulseApi } = require('../src/api')

function createMock() {
	const requests = []
	const self = {
		state: {
			online: true,
			status: null,
			timers: {},
			goals: [],
			variableSets: [],
			rules: [],
			alerts: null,
			pages: {},
			speakers: [],
			overlayList: [],
			slideshows: [],
			videos: [],
			cutouts: [],
			overlayVisibility: [],
			chatChoices: [],
			obsLayout: {
				layouts: [{ id: 'layout-main', name: 'Main Cam Focus', sceneName: 'Gaming' }],
				sourceSlots: [
					{
						id: 'slot-camera',
						name: 'Camera',
						sceneName: 'Gaming',
						selectedSource: 'Facecam',
						sources: [{ sourceName: 'Facecam' }, { sourceName: '4K Camera' }],
					},
				],
			},
			creditSuite: {
				enabled: true,
				activeProjectId: 'cinematic-feature',
				projects: [
					{ id: 'cinematic-feature', name: 'Cinematic Feature' },
					{ id: 'quick-roll', name: 'Quick Roll' },
				],
				transport: {
					projectId: 'cinematic-feature',
					projectName: 'Cinematic Feature',
					playing: true,
					state: 'playing',
					timeSec: 15,
					durationSec: 80,
					remainingSec: 65,
					progressPct: 19,
					speedRate: 1.5,
				},
			},
			operator: {
				activeProfileId: 'op-live',
				profiles: [
					{ id: 'op-live', name: 'Live Show' },
					{ id: 'op-intermission', name: 'Intermission' },
				],
				runbooks: [
					{
						id: 'pre-show',
						name: 'Pre-Show Checklist',
						items: [
							{ id: 'cue-1', kind: 'task', text: 'Check mic levels', done: false },
							{ id: 'cue-2', kind: 'task', text: 'Start recording', done: true },
						],
					},
				],
			},
			multiplayerBingo: {
				activePackId: 'default-race',
				activePack: {
					id: 'default-race',
					name: 'Default Race',
					prompts: ['Boss defeated', 'Found secret room', 'No-hit stage'],
				},
				packs: [
					{ id: 'default-race', name: 'Default Race' },
					{ id: 'speedrun-pack', name: 'Speedrun Pack' },
				],
				session: {
					locked: false,
					hidden: false,
					fourCorners: true,
					confirmCalls: true,
					pendingCalls: [{ prompt: 1, cardId: 'card-1' }],
					focusedCardId: 'card-1',
					cards: [
						{ id: 'card-1', playerName: 'Alex', hasBingo: true },
						{ id: 'card-2', name: 'Sam', hasBingo: false },
					],
				},
			},
			bingoDisplays: [{ id: 'disp-bingo-1', name: 'Main Bingo Card', kind: 'bingo' }],
		},
		api: {
			request: async (path, opts) => {
				requests.push({ path, opts })
				return { ok: true }
			},
		},
		async parseVariablesInString(v) {
			return v
		},
		setActionDefinitions(d) {
			self.actions = d
		},
		setFeedbackDefinitions(d) {
			self.feedbacks = d
		},
		setPresetDefinitions(d) {
			self.presets = d
		},
		setVariableDefinitions(d) {
			self.variableDefinitions = d
		},
		setVariableValues(v) {
			self.variableValues = v
		},
		checkFeedbacks() {},
		async poll() {},
		logs: [],
		log(level, message) {
			self.logs.push({ level, message })
		},
	}

	return { self, requests }
}

test('OBS source states use scoped active IDs, dynamic choices and encoded control requests', async () => {
	const { self, requests } = createMock()
	const api = new StreamPulseApi('localhost', 3000)
	api.request = self.api.request
	self.api = api
	const first = { id: 'wide & one', name: 'Wide', sceneName: 'Show', sceneItemId: 7, sourceName: 'Camera' }
	const second = { ...first, id: 'close/two', name: 'Close', containerName: 'Show' }
	const other = { ...first, id: 'other', name: 'Other', containerName: 'Group' }
	self.state.obsSourceStates = {
		enabled: true,
		obsConnected: true,
		states: [first, second, other],
		items: [
			{ ...first, status: 'active', activeStateIds: [first.id, second.id], lastStateId: second.id },
			{ ...other, status: 'modified', activeStateIds: [], lastStateId: other.id },
		],
	}
	defineActions(self)
	defineFeedbacks(self)
	defineVariables(self)
	updateVariables(self)
	assert.equal(self.actions.obs_source_state_apply.options[0].choices[0].label, 'Camera (1 scene)')
	assert.equal(self.feedbacks.obs_source_state_active.options[0].choices[0].label, 'Show / Camera [7] — Wide')
	const active = self.feedbacks.obs_source_state_active.callback
	assert.equal(active({ options: { id: first.id } }), true)
	assert.equal(active({ options: { id: second.id } }), true)
	assert.equal(active({ options: { id: other.id } }), false)
	self.state.obsSourceStates.items[0].activeStateIds.push(other.id)
	assert.equal(active({ options: { id: other.id } }), false)
	assert.equal(self.variableValues.obs_source_states_active, '1')
	assert.equal(self.variableValues.obs_source_states_modified, '1')
	assert.equal(self.variableValues.obs_source_states_count, '3')
	assert.ok(Array.isArray(self.variableDefinitions))
	await self.actions.obs_source_state_apply.callback({ options: { id: first.id } })
	await self.actions.obs_source_state_cycle.callback({ options: { id: first.id, dir: 'prev' } })
	await self.actions.obs_source_state_toggle.callback({ options: { a: first.id, b: second.id } })
	await self.actions.obs_source_state_toggle.callback({ options: { a: first.id, b: other.id } })
	await self.actions.obs_source_state_apply.callback({ options: { id: first.id, animation: 'default' } })
	await self.actions.obs_source_state_cycle.callback({ options: { id: first.id, dir: 'next', animation: 'default' } })
	await self.actions.obs_source_state_toggle.callback({ options: { a: first.id, b: second.id, animation: 'default' } })
	assert.deepEqual(
		requests.map(({ path, opts }) => [path, opts.method]),
		[
			['/api/obs-layout/source-states/apply?id=wide+%26+one', 'POST'],
			['/api/obs-layout/source-states/cycle?id=wide+%26+one&dir=prev', 'POST'],
			['/api/obs-layout/source-states/toggle?a=wide+%26+one&b=close%2Ftwo', 'POST'],
			['/api/obs-layout/source-states/apply?id=wide+%26+one&animation=default', 'POST'],
			['/api/obs-layout/source-states/cycle?id=wide+%26+one&dir=next&animation=default', 'POST'],
			['/api/obs-layout/source-states/toggle?a=wide+%26+one&b=close%2Ftwo&animation=default', 'POST'],
		],
	)
	const signature = choiceSignature(self.state)
	second.name = 'Tight'
	assert.notEqual(choiceSignature(self.state), signature)
	self.state.online = false
	assert.equal(active({ options: { id: first.id } }), false)
	updateVariables(self)
	assert.equal(self.variableValues.obs_source_states_enabled, 'unavailable')
	assert.equal(self.variableValues.obs_source_states_active, '')
})

test('OBS source states use live shared polling and clear stale snapshots on failure', async () => {
	const snapshot = { states: [], items: [], enabled: true, obsConnected: false }
	const api = { sourceStates: async () => snapshot }
	const jobs = jobsFor(api, ['live'])
	assert.deepEqual((await collect(jobs)).obsSourceStates, snapshot)
	api.sourceStates = async () => {
		throw new Error('unavailable')
	}
	assert.equal((await collect(jobs)).obsSourceStates, null)
	const client = new StreamPulseApi('localhost', 3000)
	client.request = async (path) => path
	assert.equal(await client.sourceStates(), '/api/obs-layout/source-states/status')
})

test('OBS source states: active-scene actions and by-name feedback follow live program scene', async () => {
	const { self, requests } = createMock()
	self.api = new StreamPulseApi('localhost', 3000)
	self.api.request = async (path, opts) => {
		requests.push({ path, opts })
		return { ok: true }
	}
	self.state.obsSourceStates = {
		enabled: true,
		obsConnected: true,
		currentSceneName: 'Gameplay',
		states: [
			{ id: 's1', sceneName: 'Just Chatting', sourceName: 'Facecam', sceneItemId: 10, name: 'Corner' },
			{ id: 's2', sceneName: 'Just Chatting', sourceName: 'Facecam', sceneItemId: 10, name: 'Full' },
			{ id: 's3', sceneName: 'Gameplay', sourceName: 'Facecam', sceneItemId: 22, name: 'Corner' },
			{ id: 's4', sceneName: 'Gameplay', sourceName: 'Facecam', sceneItemId: 22, name: 'Full' },
		],
		items: [
			{ sceneName: 'Just Chatting', sourceName: 'Facecam', sceneItemId: 10, status: 'active', activeStateIds: ['s2'] },
			{ sceneName: 'Gameplay', sourceName: 'Facecam', sceneItemId: 22, status: 'active', activeStateIds: ['s3'] },
		],
	}
	defineActions(self)
	defineFeedbacks(self)

	assert.equal(
		self.feedbacks.obs_source_state_active_by_name.callback({ options: { source: 'Facecam', name: 'Corner' } }),
		true,
	)
	assert.equal(
		self.feedbacks.obs_source_state_active_by_name.callback({ options: { source: 'Facecam', name: 'Full' } }),
		false,
	)

	// Switching live scene flips the feedback automatically
	self.state.obsSourceStates.currentSceneName = 'Just Chatting'
	assert.equal(
		self.feedbacks.obs_source_state_active_by_name.callback({ options: { source: 'Facecam', name: 'Full' } }),
		true,
	)
	assert.equal(
		self.feedbacks.obs_source_state_active_by_name.callback({ options: { source: 'Facecam', name: 'Corner' } }),
		false,
	)

	await self.actions.obs_source_state_apply.callback({
		options: { source: 'Facecam', name: 'Corner', scene: 'all', animation: 'auto' },
	})
	await self.actions.obs_source_state_toggle.callback({
		options: { source: 'Facecam', nameA: 'Corner', nameB: 'Full', scene: 'active', animation: 'default' },
	})
	await self.actions.obs_source_state_cycle.callback({
		options: { source: 'Facecam', scene: 'all', dir: 'next', animation: 'auto' },
	})
	await self.actions.obs_source_state_cycle.callback({
		options: { source: 'Facecam', scene: 'Gameplay', dir: 'prev', animation: 'auto' },
	})

	assert.deepEqual(
		requests.map((r) => r.path),
		[
			'/api/obs-layout/source-states/apply?source=Facecam&name=Corner&scene=all',
			'/api/obs-layout/source-states/toggle?source=Facecam&nameA=Corner&nameB=Full&scene=active&animation=default',
			'/api/obs-layout/source-states/cycle?source=Facecam&dir=next&scene=all',
			'/api/obs-layout/source-states/cycle?source=Facecam&dir=prev&scene=Gameplay',
		],
	)
})
test('Credit Suite: actions, variables, feedbacks, presets and choiceSignature follow live state', async () => {
	const { self, requests } = createMock()
	defineActions(self)
	defineFeedbacks(self)
	definePresets(self)
	defineVariables(self)
	updateVariables(self)

	assert.equal(self.variableValues.credit_suite_playing, 'yes')
	assert.equal(self.variableValues.credit_suite_state, 'playing')
	assert.equal(self.variableValues.credit_suite_project_id, 'cinematic-feature')
	assert.equal(self.variableValues.credit_suite_project, 'Cinematic Feature')
	assert.equal(self.variableValues.credit_suite_time, '0:15')
	assert.equal(self.variableValues.credit_suite_duration, '1:20')
	assert.equal(self.variableValues.credit_suite_remaining, '1:05')
	assert.equal(self.variableValues.credit_suite_progress, '19%')
	assert.equal(self.variableValues.credit_suite_speed, '1.5x')

	assert.equal(self.feedbacks.credit_suite_playing.callback(), true)
	assert.equal(self.feedbacks.credit_suite_active_project.callback({ options: { project: 'cinematic-feature' } }), true)
	assert.equal(self.feedbacks.credit_suite_active_project.callback({ options: { project: 'quick-roll' } }), false)

	await self.actions.credit_suite_transport.callback({ options: { action: 'restart', project: 'quick-roll' } })
	await self.actions.credit_suite_activate.callback({ options: { project: 'quick-roll' } })
	await self.actions.credit_suite_jump.callback({
		options: { mode: 'marker', target: 'Cast', play: 'true', project: '' },
	})
	await self.actions.credit_suite_jump.callback({
		options: { mode: 'seek', target: '22.5', play: 'false', project: '' },
	})
	await self.actions.credit_suite_speed.callback({ options: { rate: '2', project: '' } })

	assert.deepEqual(
		requests.map((r) => [r.path, r.opts.body]),
		[
			['/api/credit-suite/restart', { projectId: 'quick-roll' }],
			['/api/credit-suite/activate', { projectId: 'quick-roll' }],
			['/api/credit-suite/jump', { marker: 'Cast', play: true }],
			['/api/credit-suite/seek', { t: 22.5, play: false }],
			['/api/credit-suite/speed', { rate: 2 }],
		],
	)

	assert.equal(self.presets.credit_suite_toggle.category, 'Credit Suite')
	assert.equal(self.presets.credit_suite_restart.category, 'Credit Suite')

	const sigBefore = choiceSignature(self.state)
	self.state.creditSuite.projects.push({ id: 'finale', name: 'Season Finale' })
	assert.notEqual(choiceSignature(self.state), sigBefore)
})

test('Credit Suite presentation: project slides, cue controls and live state', async () => {
	const { self, requests } = createMock()
	self.state.creditSuite.projects.push({
		id: 'slides',
		name: 'Show',
		mode: 'presentation',
		blocks: [
			{ id: 'one', title: 'Opening', type: 'card', enabled: true },
			{ id: 'two', title: 'Closing', type: 'card' },
			{ id: 'hidden', title: 'Hidden', type: 'card', enabled: false },
			{ id: 'spacer', title: 'Spacer', type: 'spacer', enabled: true },
		],
	})
	self.state.creditSuite.transport = {
		mode: 'presentation',
		projectId: 'slides',
		projectName: 'Show',
		cueId: 'one',
		cueName: 'Opening',
		cueIndex: 0,
		cueCount: 2,
		nextCueId: 'two',
		nextCueName: 'Closing',
		pendingCueId: 'two',
		phase: 'holding',
		manualHold: true,
		durationSec: null,
		remainingSec: null,
		timeSec: 8,
		buildIndex: 1,
		buildCount: 3,
		remainingBuilds: 2,
		recording: true,
		programRevision: 7,
		playing: true,
	}
	defineActions(self)
	defineFeedbacks(self)
	definePresets(self)
	defineVariables(self)
	updateVariables(self)
	const selection = JSON.stringify(['slides', 'one'])
	const choices = self.actions.credit_suite_cue_take.options[0].choices
	assert.deepEqual(
		choices.map((choice) => choice.label),
		['Show — Opening', 'Show — Closing'],
	)
	assert.deepEqual(
		self.actions.credit_suite_cue_control.options[1].choices.map((choice) => choice.id),
		['', 'slides'],
	)
	await self.actions.credit_suite_cue_take.callback({ options: { slide: selection } })
	for (const action of [
		'next',
		'previous',
		'builds/next',
		'builds/previous',
		'update',
		'restart',
		'clear',
		'pause',
		'resume',
		'record-start',
		'record-stop',
		'take',
	]) {
		await self.actions.credit_suite_cue_control.callback({ options: { action, project: 'slides' } })
	}
	assert.deepEqual(requests[0], {
		path: '/api/credit-suite/cues/take',
		opts: { method: 'POST', body: { projectId: 'slides', cueId: 'one' } },
	})
	assert.deepEqual(
		requests.slice(1).map((request) => request.path),
		[
			'/api/credit-suite/cues/next',
			'/api/credit-suite/cues/previous',
			'/api/credit-suite/cues/builds/next',
			'/api/credit-suite/cues/builds/previous',
			'/api/credit-suite/cues/update',
			'/api/credit-suite/cues/restart',
			'/api/credit-suite/cues/clear',
			'/api/credit-suite/cues/pause',
			'/api/credit-suite/cues/resume',
			'/api/credit-suite/cues/record-start',
			'/api/credit-suite/cues/record-stop',
			'/api/credit-suite/cues/take',
		],
	)
	assert.ok(requests.slice(1).every((request) => request.opts.body.projectId === 'slides'))
	await self.actions.credit_suite_cue_control.callback({ options: { action: 'next', project: '' } })
	assert.deepEqual(requests.at(-1).opts.body, {})
	assert.equal(self.variableValues.credit_suite_duration, 'Hold')
	assert.equal(self.variableValues.credit_suite_remaining, 'Hold')
	assert.equal(self.variableValues.credit_suite_progress, '')
	assert.equal(self.variableValues.credit_suite_cue_index, '1')
	assert.equal(self.variableValues.credit_suite_next_cue_name, 'Closing')
	assert.equal(self.variableValues.credit_suite_pending_cue_id, 'two')
	assert.equal(self.variableValues.credit_suite_remaining_builds, '2')
	assert.equal(self.variableValues.credit_suite_recording, 'yes')
	assert.equal(self.variableValues.credit_suite_program_revision, '7')
	assert.equal(self.feedbacks.credit_suite_cue_live.callback({ options: { slide: selection } }), true)
	assert.equal(
		self.feedbacks.credit_suite_cue_live.callback({ options: { slide: JSON.stringify(['other', 'one']) } }),
		false,
	)
	assert.equal(self.feedbacks.credit_suite_cue_phase.callback({ options: { phase: 'holding' } }), true)
	assert.equal(self.feedbacks.credit_suite_cue_hold.callback(), true)
	assert.equal(self.feedbacks.credit_suite_cue_recording.callback(), true)
	assert.equal(self.presets.credit_suite_presentation_next_build.steps[0].down[0].options.action, 'builds/next')
	self.state.creditSuite.transport.durationSec = 20
	self.state.creditSuite.transport.remainingSec = 12
	self.state.creditSuite.transport.manualHold = false
	updateVariables(self)
	assert.equal(self.variableValues.credit_suite_duration, '0:20')
	assert.equal(self.variableValues.credit_suite_remaining, '0:12')
	assert.equal(self.feedbacks.credit_suite_cue_hold.callback(), false)
	self.state.online = false
	assert.equal(self.feedbacks.credit_suite_cue_live.callback({ options: { slide: selection } }), false)
	self.state.online = true
	const sig = choiceSignature(self.state)
	self.state.creditSuite.projects[2].blocks[0].title = 'New opening'
	assert.notEqual(choiceSignature(self.state), sig)
	self.state.creditSuite.transport = { playing: false, timeSec: 0, durationSec: 20, remainingSec: 20 }
	updateVariables(self)
	assert.equal(self.variableValues.credit_suite_mode, 'credits')
	assert.equal(self.variableValues.credit_suite_remaining, '0:20')
	assert.equal(self.variableValues.credit_suite_cue_name, '')
	assert.equal(self.feedbacks.credit_suite_cue_recording.callback(), false)
})

test('OBS slot Hidden and Standby modes have independent actions, tallies, preset matches and variables', async () => {
	const { self, requests } = createMock()
	const slot = self.state.obsLayout.sourceSlots[0]
	slot.selectedSource = ''
	slot.emptyMode = 'standby'
	slot.standbySource = 'Fictional Holding Scene'
	self.state.obsLayout.sourceSlotPresets = [
		{ id: 'hidden', name: 'Hidden', assignments: [{ slotId: slot.id, sourceName: '' }] },
		{ id: 'standby', name: 'Standby', assignments: [{ slotId: slot.id, sourceName: '', emptyMode: 'standby' }] },
	]
	defineActions(self)
	defineFeedbacks(self)
	defineVariables(self)
	updateVariables(self)
	assert.equal(self.feedbacks.obs_source_slot_active.callback({ options: { selection: `${slot.id}::` } }), false)
	assert.equal(self.feedbacks.obs_source_slot_mode.callback({ options: { slot: slot.id, mode: 'standby' } }), true)
	assert.equal(self.feedbacks.obs_source_slot_mode.callback({ options: { slot: slot.id, mode: 'hidden' } }), false)
	assert.equal(self.feedbacks.obs_slot_preset_active.callback({ options: { preset: 'hidden' } }), false)
	assert.equal(self.feedbacks.obs_slot_preset_active.callback({ options: { preset: 'standby' } }), true)
	const modeKey = Object.keys(self.variableValues).find((key) => key.startsWith('obs_slot_') && key.endsWith('_mode'))
	assert.ok(modeKey)
	assert.equal(self.variableValues[modeKey], 'standby')
	assert.equal(self.variableValues[modeKey.replace(/_mode$/, '_active')], 'Standby')
	assert.equal(self.variableValues[modeKey.replace(/_mode$/, '_standby_source')], slot.standbySource)
	const standbySignature = choiceSignature(self.state)
	slot.emptyMode = 'hidden'
	assert.notEqual(choiceSignature(self.state), standbySignature)
	assert.equal(self.feedbacks.obs_source_slot_active.callback({ options: { selection: `${slot.id}::` } }), true)
	const presetChoices = self.actions.obs_layout_slot_preset_apply.options[0].choices
	assert.match(presetChoices.find((c) => c.id === 'standby').label, /: Standby\]$/)
	assert.match(presetChoices.find((c) => c.id === 'hidden').label, /: Hidden\]$/)
	await self.actions.obs_layout_source_slot_mode.callback({ options: { slot: slot.id, mode: 'standby' } })
	assert.deepEqual(requests[0].opts.body, { id: slot.id, sourceName: '', emptyMode: 'standby' })
	await self.actions.obs_layout_source_slot_cycle.callback({
		options: { slot: slot.id, dir: 'next', includeHidden: true, includeStandby: true },
	})
	assert.deepEqual(requests[1].opts.body, {
		id: slot.id,
		dir: 'next',
		includeHidden: true,
		includeStandby: true,
	})
})

test('OBS Layout, Operator Mode and Multiplayer Bingo: actions, feedbacks and variables work cleanly', async () => {
	const { self, requests } = createMock()
	defineActions(self)
	defineFeedbacks(self)
	defineVariables(self)
	updateVariables(self)

	assert.equal(self.variableValues.obs_layout_count, '1')
	assert.equal(self.variableValues.obs_source_slots_count, '1')
	assert.equal(self.variableValues.operator_profile_id, 'op-live')
	assert.equal(self.variableValues.operator_profile, 'Live Show')
	assert.equal(self.variableValues.multiplayer_bingo_players, '2')
	assert.equal(self.variableValues.multiplayer_bingo_locked, 'no')
	assert.equal(self.variableValues.multiplayer_bingo_hidden, 'no')
	assert.equal(self.variableValues.multiplayer_bingo_focused, 'Alex')
	assert.equal(self.variableValues.multiplayer_bingo_winners, '1')

	assert.equal(self.feedbacks.operator_profile_active.callback({ options: { profile: 'op-live' } }), true)
	assert.equal(self.feedbacks.multiplayer_bingo_locked.callback(), false)
	assert.equal(self.feedbacks.multiplayer_bingo_hidden.callback(), false)
	assert.equal(
		self.feedbacks.obs_source_slot_active.callback({ options: { selection: 'slot-camera::4K Camera' } }),
		false,
	)
	assert.equal(
		self.feedbacks.obs_source_slot_active.callback({
			options: { selection: `slot-camera::${self.state.obsLayout.sourceSlots[0].selectedSource}` },
		}),
		true,
	)
	const camInputOpt = self.actions.obs_layout_source_slot.options.find((o) => o.id === 'source_slot-camera')
	assert.ok(
		camInputOpt?.choices.some((c) => c.id === ''),
		'should offer (Hidden) choice for source slot inputs',
	)

	await self.actions.obs_layout_apply.callback({ options: { layout: 'layout-main', durationMs: 650 } })
	await self.actions.obs_layout_source_slot.callback({ options: { selection: 'slot-camera::4K Camera' } })
	await self.actions.obs_layout_source_slot.callback({ options: { selection: 'slot-camera::' } })
	await self.actions.obs_layout_source_slot_cycle.callback({
		options: { slot: 'slot-camera', dir: 'next', includeHidden: true },
	})
	await self.actions.operator_profile_select.callback({ options: { profile: 'op-intermission', customTarget: '' } })
	await self.actions.multiplayer_bingo_flags.callback({ options: { field: 'locked', mode: 'toggle' } })
	await self.actions.multiplayer_bingo_focus.callback({ options: { card: 'card-2', toggle: true } })
	// Unconfirmed board reset should warn and NOT send request
	await self.actions.multiplayer_bingo_board.callback({ options: { action: 'reset', confirm: false } })
	await self.actions.multiplayer_bingo_board.callback({ options: { action: 'shuffle', confirm: true } })

	assert.deepEqual(
		requests.map((r) => [r.path, r.opts.body]),
		[
			['/api/obs-layout/layouts/apply', { id: 'layout-main', durationMs: 650 }],
			['/api/obs-layout/source-slots/select', { id: 'slot-camera', sourceName: '4K Camera' }],
			['/api/obs-layout/source-slots/select', { id: 'slot-camera', sourceName: '' }],
			[
				'/api/obs-layout/source-slots/cycle',
				{ id: 'slot-camera', dir: 'next', includeHidden: true, includeStandby: false },
			],
			['/api/operator/profile/select', { id: 'op-intermission' }],
			['/api/multiplayer-bingo/flags?history=summary', { locked: true }],
			['/api/multiplayer-bingo/focus?history=summary', { card: 'card-2', toggle: true }],
			['/api/multiplayer-bingo/shuffle?history=summary', undefined],
		],
	)
})

test('Operator Runbooks, Multiplayer Bingo full parity, OBS Aspect, and Display Library Bingo work cleanly', async () => {
	const { self, requests } = createMock()
	defineActions(self)
	defineFeedbacks(self)
	definePresets(self)
	defineVariables(self)
	updateVariables(self)

	// New variables
	assert.equal(self.variableValues.operator_runbooks_count, '1')
	assert.equal(self.variableValues.mp_bingo_four_corners, 'yes')
	assert.equal(self.variableValues.mp_bingo_confirm_calls, 'yes')
	assert.equal(self.variableValues.mp_bingo_pending_count, '1')

	// New feedbacks
	assert.equal(self.feedbacks.mp_bingo_four_corners.callback(), true)
	assert.equal(self.feedbacks.mp_bingo_confirm_calls.callback(), true)
	assert.equal(self.feedbacks.mp_bingo_pending_calls.callback(), true)

	// Object-map pendingCalls also supported
	self.state.multiplayerBingo.session.pendingCalls = { 0: { cardId: 'card-1' }, 2: { cardId: 'card-2' } }
	updateVariables(self)
	assert.equal(self.variableValues.mp_bingo_pending_count, '2')
	assert.equal(self.feedbacks.mp_bingo_pending_calls.callback(), true)

	// Empty pendingCalls clears feedback
	self.state.multiplayerBingo.session.pendingCalls = []
	updateVariables(self)
	assert.equal(self.variableValues.mp_bingo_pending_count, '0')
	assert.equal(self.feedbacks.mp_bingo_pending_calls.callback(), false)

	// Operator runbook actions
	await self.actions.operator_runbook_toggle.callback({
		options: { runbook: 'pre-show', customRunbook: '', targetType: 'index', index: 2, itemId: '', done: 'true' },
	})
	await self.actions.operator_runbook_toggle.callback({
		options: {
			runbook: 'pre-show',
			customRunbook: '',
			targetType: 'itemId',
			index: 1,
			itemId: 'cue-1',
			done: 'toggle',
		},
	})
	await self.actions.operator_runbook_reset.callback({
		options: { runbook: 'pre-show', customRunbook: '', confirm: false },
	})
	await self.actions.operator_runbook_reset.callback({
		options: { runbook: 'pre-show', customRunbook: '', confirm: true },
	})

	// Multiplayer Bingo new actions
	await self.actions.multiplayer_bingo_flags.callback({ options: { field: 'fourCorners', mode: 'toggle' } })
	await self.actions.multiplayer_bingo_flags.callback({ options: { field: 'confirmCalls', mode: 'false' } })
	await self.actions.multiplayer_bingo_call.callback({ options: { prompt: '1', customPrompt: '', mode: 'true' } })
	await self.actions.multiplayer_bingo_call.callback({ options: { prompt: '0', customPrompt: '2', mode: 'toggle' } })
	await self.actions.multiplayer_bingo_pack_select.callback({ options: { pack: 'speedrun-pack', confirm: false } })
	await self.actions.multiplayer_bingo_pack_select.callback({ options: { pack: 'speedrun-pack', confirm: true } })
	await self.actions.multiplayer_bingo_pending.callback({ options: { action: 'confirm', scope: 'all' } })
	await self.actions.multiplayer_bingo_pending.callback({
		options: { action: 'dismiss', scope: 'prompt', prompt: '1', customPrompt: '' },
	})

	// OBS Layout Aspect Ratio action
	await self.actions.obs_layout_aspect.callback({
		options: { sourceName: 'Facecam', ratio: 'cycle', durationMs: 450 },
	})
	await self.actions.obs_layout_aspect.callback({
		options: { sourceName: 'Facecam', ratio: '9:16', durationMs: 600 },
	})
	await self.actions.obs_layout_aspect.callback({
		options: { sourceName: 'Facecam', ratio: 'custom', customW: 3840, customH: 2160, durationMs: 0 },
	})

	// Display Library Bingo action
	await self.actions.display_bingo_control.callback({
		options: { display: 'disp-bingo-1', customDisplay: '', action: 'toggle', cell: 4, stamped: 'true', confirm: false },
	})
	await self.actions.display_bingo_control.callback({
		options: {
			display: 'disp-bingo-1',
			customDisplay: '',
			action: 'toggle',
			cell: 4,
			stamped: 'toggle',
			confirm: false,
		},
	})
	await self.actions.display_bingo_control.callback({
		options: {
			display: 'disp-bingo-1',
			customDisplay: '',
			action: 'shuffle',
			cell: 0,
			stamped: 'toggle',
			confirm: false,
		},
	})
	await self.actions.display_bingo_control.callback({
		options: {
			display: 'disp-bingo-1',
			customDisplay: '',
			action: 'shuffle',
			cell: 0,
			stamped: 'toggle',
			confirm: true,
		},
	})
	await self.actions.display_bingo_control.callback({
		options: { display: '', customDisplay: 'custom-bingo', action: 'reset', cell: 0, stamped: 'toggle', confirm: true },
	})

	assert.deepEqual(
		requests.map((r) => [r.path, r.opts.body]),
		[
			['/api/operator/runbooks/pre-show/toggle', { index: 1, done: true }],
			['/api/operator/runbooks/pre-show/toggle', { itemId: 'cue-1' }],
			['/api/operator/runbooks/pre-show/reset', undefined],
			['/api/multiplayer-bingo/flags?history=summary', { fourCorners: false }],
			['/api/multiplayer-bingo/flags?history=summary', { confirmCalls: false }],
			['/api/multiplayer-bingo/call?history=summary', { prompt: 1, called: true }],
			['/api/multiplayer-bingo/call?history=summary', { prompt: 2 }],
			['/api/multiplayer-bingo/packs/select?history=summary', { id: 'speedrun-pack' }],
			['/api/multiplayer-bingo/confirm?history=summary', { all: true }],
			['/api/multiplayer-bingo/dismiss?history=summary', { prompt: 1 }],
			['/api/obs-layout/aspect', { sourceName: 'Facecam', action: 'cycle', durationMs: 450 }],
			['/api/obs-layout/aspect', { sourceName: 'Facecam', action: 'set', ratio: '9:16', durationMs: 600 }],
			[
				'/api/obs-layout/aspect',
				{ sourceName: 'Facecam', action: 'set', ratio: 'custom', customW: 3840, customH: 2160, durationMs: 0 },
			],
			['/api/variable-displays/disp-bingo-1/bingo/toggle', { cell: 4, stamped: true }],
			['/api/variable-displays/disp-bingo-1/bingo/toggle', { cell: 4 }],
			['/api/variable-displays/disp-bingo-1/bingo/shuffle', undefined],
			['/api/variable-displays/custom-bingo/bingo/reset', undefined],
		],
	)

	// Presets present
	assert.equal(self.presets.operator_runbook_toggle_cue1.category, 'Operator')
	assert.equal(self.presets.operator_runbook_reset.category, 'Operator')
	assert.equal(self.presets.mp_bingo_confirm_all_pending.category, 'Multiplayer Bingo')
	assert.equal(self.presets.mp_bingo_four_corners_toggle.category, 'Multiplayer Bingo')

	// choiceSignature tracks runbooks, bingo packs/prompts, and bingo displays
	const sig1 = choiceSignature(self.state)
	self.state.operator.runbooks.push({ id: 'post-show', name: 'Post-Show', items: [] })
	const sig2 = choiceSignature(self.state)
	assert.notEqual(sig2, sig1)

	self.state.multiplayerBingo.packs.push({ id: 'new-pack', name: 'New Pack' })
	const sig3 = choiceSignature(self.state)
	assert.notEqual(sig3, sig2)

	self.state.bingoDisplays.push({ id: 'disp-bingo-2', name: 'Side Bingo', kind: 'bingo' })
	const sig4 = choiceSignature(self.state)
	assert.notEqual(sig4, sig3)
})

test('OBS Framing Presets and Auto-Crop Companion actions, feedback, and choiceSignature work cleanly', async () => {
	const { self, requests } = createMock()
	self.state.obsLayout.sources = {
		'RetroTINK 4K': { ratio: 'native', cropLeft: 240, cropRight: 232, cropTop: 16, cropBottom: 8 },
	}
	self.state.obsLayout.framingPresets = [
		{
			id: 'fp-saturn',
			sourceName: 'RetroTINK 4K',
			name: 'Sega Saturn',
			ratio: 'native',
			cropLeft: 240,
			cropRight: 232,
			cropTop: 16,
			cropBottom: 8,
		},
	]
	defineActions(self)
	defineFeedbacks(self)

	assert.equal(self.feedbacks.obs_framing_preset_active.callback({ options: { preset: 'fp-saturn' } }), true)
	const sigBefore = choiceSignature(self.state)
	self.state.obsLayout.framingPresets.push({
		id: 'fp-snes',
		sourceName: 'RetroTINK 4K',
		name: 'SNES',
		ratio: 'native',
		cropLeft: 220,
		cropRight: 220,
		cropTop: 8,
		cropBottom: 8,
	})
	assert.notEqual(choiceSignature(self.state), sigBefore)

	await self.actions.obs_layout_framing_preset_apply.callback({ options: { preset: 'fp-saturn', durationMs: 250 } })
	await self.actions.obs_layout_framing_preset_apply.callback({
		options: { preset: 'fp-saturn', durationMs: -1, replaceCrop: true },
	})
	await self.actions.obs_layout_auto_crop.callback({
		options: { sourceName: 'RetroTINK 4K', resetFirst: true, threshold: 18, savePreset: 'PS1' },
	})
	assert.deepEqual(
		requests.map((r) => [r.path, r.opts.body]),
		[
			['/api/obs-layout/framing-presets/apply', { id: 'fp-saturn', durationMs: 250 }],
			['/api/obs-layout/framing-presets/apply', { id: 'fp-saturn', replaceCrop: true }],
			['/api/obs-layout/auto-crop', { sourceName: 'RetroTINK 4K', resetFirst: true, threshold: 18, savePreset: 'PS1' }],
		],
	)
})

test('OBS framing source pickers refresh and retain manual and variable overrides', async () => {
	const { self, requests } = createMock()
	self.state.obsLayout.sourceSlots.forEach((slot) => (slot.sources = []))
	defineActions(self)
	assert.deepEqual(self.actions.obs_layout_auto_crop.options.find((option) => option.id === 'selectedSource').choices, [
		{ id: '', label: '(select a source or use manual override)' },
	])
	await self.actions.obs_layout_auto_crop.callback({ options: {} })
	assert.equal(requests.length, 0)
	assert.match(self.logs.at(-1).message, /source name is required/)
	self.state.obsBorders = { knownSources: ['RetroTINK 4K', 'Frame: Main'] }
	self.state.obsPatterns = { knownPatternSources: ['RetroTINK 4K'] }
	self.state.obsLayout.sourceSlots[0].slotScene = 'Slot: Camera'
	self.state.obsLayout.sourceSlots[0].sources = [{ sourceName: 'Camera Input' }]
	self.state.obsLayout.sources = { 'Saved Aspect Source': {} }
	self.parseVariablesInString = async (value) => (value === '$(source)' ? 'Variable Camera' : value)
	defineActions(self)

	for (const id of ['obs_layout_auto_crop', 'obs_layout_aspect', 'obs_layout_framing_preset_apply']) {
		const picker = self.actions[id].options.find((option) => option.id === 'selectedSource')
		assert.equal(picker.default, '')
		assert.deepEqual(
			picker.choices.map((choice) => choice.id),
			['', 'Camera Input', 'Frame: Main', 'RetroTINK 4K', 'Saved Aspect Source', 'Slot: Camera'],
		)
		assert.equal(self.actions[id].options.find((option) => option.id === 'sourceName').type, 'textinput')
	}

	await self.actions.obs_layout_auto_crop.callback({ options: { selectedSource: 'RetroTINK 4K' } })
	await self.actions.obs_layout_auto_crop.callback({
		options: { selectedSource: 'RetroTINK 4K', sourceName: '$(source)' },
	})
	await self.actions.obs_layout_auto_crop.callback({ options: { sourceName: 'Legacy Camera' } })
	await self.actions.obs_layout_aspect.callback({ options: { selectedSource: 'Frame: Main', ratio: 'native' } })
	await self.actions.obs_layout_framing_preset_apply.callback({
		options: { preset: 'fp-saturn', selectedSource: 'Slot: Camera' },
	})
	await self.actions.obs_layout_framing_preset_apply.callback({ options: { preset: 'fp-saturn' } })
	assert.deepEqual(
		requests.map((request) => request.opts.body.sourceName),
		['RetroTINK 4K', 'Variable Camera', 'Legacy Camera', 'Frame: Main', 'Slot: Camera', undefined],
	)
	const signature = choiceSignature(self.state)
	self.state.obsBorders.knownSources.push('New Camera')
	assert.notEqual(choiceSignature(self.state), signature)
	defineActions(self)
	assert.ok(
		self.actions.obs_layout_auto_crop.options
			.find((option) => option.id === 'selectedSource')
			.choices.some((choice) => choice.id === 'New Camera'),
	)
})

test('crop reset action targets the explicitly selected crop type', async () => {
	const { self, requests } = createMock()
	self.state.obsBorders = { knownSources: ['Frame A'] }
	self.state.obsLayout.layouts[0].items = [{ sceneItemId: 7, sourceName: 'Frame A' }]
	self.state.obsLayout.sourceSlots[0].slotScene = 'Slot: Camera'
	defineActions(self)
	const action = self.actions.obs_layout_crop_reset
	assert.equal(action.options.find((option) => option.id === 'mode').default, 'auto')
	const placement = action.options.find((option) => option.id === 'placement').choices[1]
	const cropSlot = action.options.find((option) => option.id === 'cropSlot').choices[0]
	const cropSource = action.options.find((option) => option.id === `crop_source_${cropSlot.id}`).choices[0]
	await action.callback({ options: { mode: 'auto', autoTarget: 'slot', autoSlot: 'slot-camera', restoreNative: true } })
	await action.callback({ options: { mode: 'auto', autoTarget: 'source', selectedSource: 'Frame A', restoreNative: true } })
	await action.callback({ options: { mode: 'gpu', selectedSource: 'Frame A' } })
	await action.callback({ options: { mode: 'placement', placement: placement.id } })
	await action.callback({
		options: { mode: 'slot', cropSlot: cropSlot.id, [`crop_source_${cropSlot.id}`]: cropSource.id },
	})
	await action.callback({
		options: { mode: 'slot', slotInput: JSON.stringify(['slot-camera', 'Facecam']) },
	})
	await action.callback({
		options: { mode: 'placement', sceneName: 'Gaming', placementSource: 'Frame A', sceneItemId: 7 },
	})
	await action.callback({ options: { mode: '' } })
	assert.deepEqual(
		requests.map((request) => request.opts.body),
		[
			{ mode: 'auto', slotId: 'slot-camera', restoreNative: true },
			{ mode: 'auto', sourceName: 'Frame A', restoreNative: true },
			{ mode: 'gpu', sourceName: 'Frame A' },
			{ mode: 'placement', sceneName: 'Gaming', containerName: 'Gaming', sceneItemId: 7, sourceName: 'Frame A' },
			{ mode: 'slot', slotId: 'slot-camera', sourceName: 'Facecam' },
			{ mode: 'slot', slotId: 'slot-camera', sourceName: 'Facecam' },
			{ mode: 'placement', sceneName: 'Gaming', containerName: 'Gaming', sceneItemId: 7, sourceName: 'Frame A' },
		],
	)
	assert.match(self.logs.at(-1).message, /crop type/)
	const before = choiceSignature(self.state)
	self.state.obsLayout.layouts[0].items.push({ sceneItemId: 8, sourceName: 'Frame B' })
	assert.notEqual(choiceSignature(self.state), before)
})

test('OBS Layout Studio exposes per-scene active layout variables and obs_layout_active feedback', () => {
	const { self } = createMock()
	self.state.status = { obs: { connected: true, currentProgramScene: 'Gameplay' } }
	self.state.obsLayout = {
		layouts: [
			{ id: 'lay-main', name: 'Main Full', sceneName: 'Gameplay' },
			{ id: 'lay-pip', name: 'Gameplay PiP', sceneName: 'Gameplay' },
			{ id: 'lay-talk', name: 'Two-Up', sceneName: 'Talk Show' },
		],
		activeLayoutsByScene: {
			Gameplay: { id: 'lay-main', name: 'Main Full', appliedAt: 1000 },
			'Talk Show': { id: 'lay-talk', name: 'Two-Up', appliedAt: 2000 },
		},
		sourceSlots: [],
		sourcePools: [],
		sourceSlotPresets: [],
	}
	defineVariables(self)
	updateVariables(self)
	defineFeedbacks(self)

	assert.equal(self.variableValues.obs_layout_active, 'Main Full')
	assert.equal(self.variableValues.obs_layout_active_id, 'lay-main')
	assert.equal(self.variableValues.obs_layout_gameplay_active, 'Main Full')
	assert.equal(self.variableValues.obs_layout_gameplay_active_id, 'lay-main')
	assert.equal(self.variableValues.obs_layout_talk_show_active, 'Two-Up')
	assert.equal(self.variableValues.obs_layout_talk_show_active_id, 'lay-talk')

	// Per-scene feedback stays lit regardless of current Program Scene when requireProgramScene is false
	assert.equal(
		self.feedbacks.obs_layout_active.callback({ options: { layout: 'lay-main', requireProgramScene: false } }),
		true,
	)
	assert.equal(
		self.feedbacks.obs_layout_active.callback({ options: { layout: 'lay-pip', requireProgramScene: false } }),
		false,
	)
	assert.equal(
		self.feedbacks.obs_layout_active.callback({ options: { layout: 'lay-talk', requireProgramScene: false } }),
		true,
	)
	// With requireProgramScene enabled, only the live Program Scene's active layout lights up
	assert.equal(
		self.feedbacks.obs_layout_active.callback({ options: { layout: 'lay-main', requireProgramScene: true } }),
		true,
	)
	assert.equal(
		self.feedbacks.obs_layout_active.callback({ options: { layout: 'lay-talk', requireProgramScene: true } }),
		false,
	)

	// Switching Program Scene updates obs_layout_active and requireProgramScene feedback
	self.state.status.obs.currentProgramScene = 'Talk Show'
	updateVariables(self)
	assert.equal(self.variableValues.obs_layout_active, 'Two-Up')
	assert.equal(self.variableValues.obs_layout_active_id, 'lay-talk')
	assert.equal(
		self.feedbacks.obs_layout_active.callback({ options: { layout: 'lay-talk', requireProgramScene: true } }),
		true,
	)
})

test('obs_layout_source_slot_mode supports toggle option to restore previous source', async () => {
	const { self, requests } = createMock()
	defineActions(self)

	await self.actions.obs_layout_source_slot_mode.callback({
		options: { slot: 'slot-camera', mode: 'standby', toggle: false },
	})
	await self.actions.obs_layout_source_slot_mode.callback({
		options: { slot: 'slot-camera', mode: 'standby', toggle: true },
	})
	assert.deepEqual(
		requests.map((r) => [r.path, r.opts.body]),
		[
			['/api/obs-layout/source-slots/select', { id: 'slot-camera', sourceName: '', emptyMode: 'standby' }],
			[
				'/api/obs-layout/source-slots/select',
				{ id: 'slot-camera', sourceName: '', emptyMode: 'standby', toggle: true },
			],
		],
	)
})

test('obs_layout_source_slot_auto_crop posts slotId and options to /api/obs-layout/auto-crop', async () => {
	const { self, requests } = createMock()
	defineActions(self)

	await self.actions.obs_layout_source_slot_auto_crop.callback({
		options: { slot: 'slot-camera', resetFirst: true, threshold: 20, savePreset: 'SNES' },
	})
	assert.deepEqual(requests, [
		{
			path: '/api/obs-layout/auto-crop',
			opts: {
				method: 'POST',
				body: { slotId: 'slot-camera', resetFirst: true, threshold: 20, savePreset: 'SNES' },
			},
		},
	])
})

test('obs_layout_source_slot and obs_source_slot_active use two-step slot -> input picker and keep legacy selection compatible', async () => {
	const { self, requests } = createMock()
	defineActions(self)
	defineFeedbacks(self)

	const optIds = self.actions.obs_layout_source_slot.options.map((o) => o.id)
	assert.ok(optIds.includes('slot'))
	assert.ok(optIds.includes('source_slot-camera'))
	const sourceOpt = self.actions.obs_layout_source_slot.options.find((o) => o.id === 'source_slot-camera')
	assert.equal(sourceOpt.isVisibleExpression, "$(options:slot) == 'slot-camera'")

	// Two-step slot -> input selection
	await self.actions.obs_layout_source_slot.callback({
		options: { slot: 'slot-camera', 'source_slot-camera': '4K Camera' },
	})
	await self.actions.obs_layout_source_slot.callback({
		options: { slot: 'slot-camera', 'source_slot-camera': '__standby__' },
	})
	// Legacy combined selection still works
	await self.actions.obs_layout_source_slot.callback({
		options: { selection: 'slot-camera::Facecam' },
	})
	assert.deepEqual(
		requests.map((r) => r.opts.body),
		[
			{ id: 'slot-camera', sourceName: '4K Camera' },
			{ id: 'slot-camera', sourceName: '', emptyMode: 'standby' },
			{ id: 'slot-camera', sourceName: 'Facecam' },
		],
	)

	// Feedback works with both new two-step options and legacy selection
	assert.equal(
		self.feedbacks.obs_source_slot_active.callback({
			options: { slot: 'slot-camera', 'source_slot-camera': 'Facecam' },
		}),
		true,
	)
	assert.equal(
		self.feedbacks.obs_source_slot_active.callback({
			options: { slot: 'slot-camera', 'source_slot-camera': '4K Camera' },
		}),
		false,
	)
	assert.equal(
		self.feedbacks.obs_source_slot_active.callback({
			options: { selection: 'slot-camera::Facecam' },
		}),
		true,
	)

	// Upgrade script migrates legacy combined selection buttons to two-step slot -> input options
	const upgrades = require('../src/upgrades')
	const action = { actionId: 'obs_layout_source_slot', options: { selection: 'slot-camera::4K Camera' } }
	const feedback = { feedbackId: 'obs_source_slot_active', options: { selection: 'slot-camera::' } }
	const res = upgrades[0](null, { actions: [action], feedbacks: [feedback] })
	assert.equal(res.updatedActions.length, 1)
	assert.equal(res.updatedFeedbacks.length, 1)
	assert.deepEqual(action.options, { slot: 'slot-camera', 'source_slot-camera': '4K Camera' })
	assert.deepEqual(feedback.options, { slot: 'slot-camera', 'source_slot-camera': '' })
})

test('two-step pickers work across OBS Layouts, Framing Presets, Runbooks, Overlay Pages, Variable Sets, and upgrade script', async () => {
	const { self, requests } = createMock()
	self.api.pageAction = async (overlay, action, body) => {
		requests.push({ path: `/api/pages/${overlay}/${action}`, opts: { body } })
	}
	self.api.variableSetControl = async (set, action, body) => {
		requests.push({ path: `/api/variable-sets/${set}/${action}`, opts: { body } })
	}
	self.state.obsLayout.layouts = [
		{ id: 'lay-main', name: 'Main Full', sceneName: 'Gameplay' },
		{ id: 'lay-talk', name: 'Two-Up', sceneName: 'Talk Show' },
	]
	self.state.obsLayout.activeLayoutsByScene = {
		Gameplay: { id: 'lay-main', name: 'Main Full' },
	}
	self.state.obsLayout.framingPresets = [
		{ id: 'fp-global', name: '4:3 Clean', sourceName: '', ratio: '4:3' },
		{ id: 'fp-snes', name: 'SNES Overscan', sourceName: 'RetroTINK', ratio: '4:3' },
	]
	self.state.operator = {
		profiles: [],
		runbooks: [{ id: 'rb-show', name: 'Show Cue Sheet', items: [{ id: 'cue-intro', title: 'Roll Intro' }] }],
	}
	self.state.pages = {
		'ov-1': {
			id: 'ov-1',
			overlayName: 'Main HUD',
			page: 'pg-2',
			pages: [
				{ id: 'pg-1', name: 'Stats', enabled: true },
				{ id: 'pg-2', name: 'Leaderboard', enabled: true },
			],
		},
	}
	self.state.variableSets = [
		{
			id: 'players',
			name: 'Players',
			slotsCount: 2,
			slotNames: ['Host', 'Guest'],
			slots: ['p1', ''],
			activeEntry: 'p1',
			roster: [
				{ id: 'p1', label: 'Nova' },
				{ id: 'p2', label: 'Echo' },
			],
		},
	]

	defineActions(self)
	await defineFeedbacks(self)

	// 1. Scene -> Layout picker on obs_layout_apply & obs_layout_active
	const laySceneOpt = self.actions.obs_layout_apply.options.find((o) => o.id.startsWith('layout_scene_gameplay'))
	assert.ok(laySceneOpt)
	await self.actions.obs_layout_apply.callback({
		options: { sceneFilter: 'Gameplay', [laySceneOpt.id]: 'lay-main', durationMs: 0 },
	})
	assert.deepEqual(requests.at(-1).opts.body, { id: 'lay-main' })
	assert.equal(
		self.feedbacks.obs_layout_active.callback({
			options: { sceneFilter: 'Gameplay', [laySceneOpt.id]: 'lay-main' },
		}),
		true,
	)

	// 2. Framing Preset scope filter
	const fpScopeOpt = self.actions.obs_layout_framing_preset_apply.options.find((o) =>
		o.id.startsWith('preset_scope_retrotink'),
	)
	assert.ok(fpScopeOpt)
	await self.actions.obs_layout_framing_preset_apply.callback({
		options: { presetScope: 'RetroTINK', [fpScopeOpt.id]: 'fp-snes', durationMs: -1 },
	})
	assert.deepEqual(requests.at(-1).opts.body, { id: 'fp-snes' })

	// 3. Runbook -> Cue dropdown
	await self.actions.operator_runbook_toggle.callback({
		options: { runbook: 'rb-show', targetType: 'cue', 'cue_rb-show': 'cue-intro', done: 'true' },
	})
	assert.deepEqual(requests.at(-1).opts.body, { itemId: 'cue-intro', done: true })

	// 4. Overlay -> Page two-step picker (actions + feedbacks)
	await self.actions.page_goto.callback({ options: { overlay: 'ov-1', 'page_ov-1': 'pg-2' } })
	assert.deepEqual(requests.at(-1).opts.body, { page: 'pg-2' })
	assert.equal(self.feedbacks.page_current.callback({ options: { overlay: 'ov-1', 'page_ov-1': 'pg-2' } }), true)
	assert.equal(self.feedbacks.page_enabled.callback({ options: { page: 'ov-1::pg-1' } }), true)

	// 5. Variable Set -> Slot & Entry dropdowns (plus manual override & feedback)
	await self.actions.variable_set_assign.callback({
		options: { set: 'players', slot_players: '2', entry_players: 'p2', slot: '', entry: '' },
	})
	assert.deepEqual(requests.at(-1).opts.body, { slot: '2', entry: 'p2' })
	assert.equal(
		self.feedbacks.variable_set_entry_active.callback({
			options: { set: 'players', entry_players: 'p1', entry: '', source: 'any' },
		}),
		true,
	)

	// 6. Upgrade script migrates legacy page & slotInput options cleanly
	const upgrades = require('../src/upgrades')
	const pageAct = { actionId: 'page_goto', options: { page: 'ov-1::pg-2' } }
	const pageFb = { feedbackId: 'page_current', options: { page: 'ov-1::pg-1' } }
	const cropAct = {
		actionId: 'obs_layout_crop_reset',
		options: { mode: 'slot', slotInput: JSON.stringify(['slot-camera', 'Facecam']) },
	}
	const upRes = upgrades[1](null, { actions: [pageAct, cropAct], feedbacks: [pageFb] })
	assert.equal(upRes.updatedActions.length, 2)
	assert.equal(upRes.updatedFeedbacks.length, 1)
	assert.deepEqual(pageAct.options, { overlay: 'ov-1', 'page_ov-1': 'pg-2' })
	assert.deepEqual(pageFb.options, { overlay: 'ov-1', 'page_ov-1': 'pg-1' })
	assert.deepEqual(cropAct.options, { mode: 'slot', cropSlot: 'slot-camera', 'crop_source_slot-camera': 'Facecam' })
})

test('OBS source pool input enable/disable action and feedback use two-step pool -> input picker', async () => {
	const { self, requests } = createMock()
	self.state.obsLayout.sourcePools = [
		{
			id: 'pool-cams',
			name: 'Cameras',
			conflictMode: 'swap',
			sources: [
				{ sourceName: 'Facecam', disabled: false },
				{ sourceName: 'Overhead Cam', disabled: true },
			],
		},
	]
	defineActions(self)
	defineFeedbacks(self)

	assert.equal(
		self.feedbacks.obs_source_pool_input_enabled.callback({
			options: { pool: 'pool-cams', 'pool_source_pool-cams': 'Facecam', state: 'enabled' },
		}),
		true,
	)
	assert.equal(
		self.feedbacks.obs_source_pool_input_enabled.callback({
			options: { pool: 'pool-cams', 'pool_source_pool-cams': 'Overhead Cam', state: 'disabled' },
		}),
		true,
	)
	assert.equal(
		self.feedbacks.obs_source_pool_input_enabled.callback({
			options: { pool: 'pool-cams', 'pool_source_pool-cams': 'Overhead Cam', state: 'enabled' },
		}),
		false,
	)

	await self.actions.obs_layout_source_pool_toggle_source.callback({
		options: { pool: 'pool-cams', 'pool_source_pool-cams': 'Overhead Cam', mode: 'toggle' },
	})
	await self.actions.obs_layout_source_pool_toggle_source.callback({
		options: { pool: 'pool-cams', 'pool_source_pool-cams': 'Facecam', mode: 'disable' },
	})

	assert.deepEqual(
		requests.map((r) => [r.path, r.opts.body]),
		[
			[
				'/api/obs-layout/source-pools/toggle-source',
				{ poolId: 'pool-cams', sourceName: 'Overhead Cam', mode: 'toggle' },
			],
			['/api/obs-layout/source-pools/toggle-source', { poolId: 'pool-cams', sourceName: 'Facecam', mode: 'disable' }],
		],
	)

	// Slot audio mute action + feedback
	self.state.obsLayout.sourceSlots[0].audioMuted = true
	assert.equal(self.feedbacks.obs_source_slot_audio_muted.callback({ options: { slot: 'slot-camera' } }), true)
	self.state.obsLayout.sourceSlots[0].audioMuted = false
	assert.equal(self.feedbacks.obs_source_slot_audio_muted.callback({ options: { slot: 'slot-camera' } }), false)

	await self.actions.obs_layout_source_slot_audio_mute.callback({
		options: { slot: 'slot-camera', mode: 'mute' },
	})
	assert.deepEqual(requests.at(-1), {
		path: '/api/obs-layout/source-slots/audio',
		opts: { method: 'POST', body: { id: 'slot-camera', mode: 'mute' } },
	})

	// Active slot audio variables
	self.state.obsLayout.sourceSlots[0].sources = [
		{ sourceName: 'Facecam', audioSources: ['Elgato Audio', 'Elgato Aux'], audioMode: 'follow' },
	]
	self.state.obsLayout.sourceSlots[0].selectedSource = 'Facecam'
	self.state.obsLayout.sourceSlots[0].audioMuted = true
	defineVariables(self)
	updateVariables(self)
	assert.equal(self.variableValues.obs_slot_camera_audio, 'Elgato Audio')
	assert.equal(self.variableValues.obs_slot_camera_audio_obs, 'Elgato_Audio')
	assert.equal(self.variableValues.obs_slot_camera_audio_sources, 'Elgato Audio, Elgato Aux')
	assert.equal(self.variableValues.obs_slot_camera_audio_muted, 'yes')
})

test('Admin token auth sends Bearer header when configured and omits when blank', async () => {
	const { StreamPulseApi } = require('../src/api')
	const origFetch = global.fetch
	const calls = []
	global.fetch = async (url, init) => {
		calls.push({ url, init })
		return { ok: true, status: 200, text: async () => '{"ok":true}' }
	}
	try {
		const authed = new StreamPulseApi('192.168.1.4', 3300, { adminToken: 'secret-tok-123' })
		await authed.request('/api/obs-layout')
		await authed.request('/api/obs-layout/layouts/apply', { method: 'POST', body: { id: 'l1' } })
		const plain = new StreamPulseApi('localhost', 3000)
		await plain.request('/api/status')
	} finally {
		global.fetch = origFetch
	}
	assert.equal(calls[0].init.headers.Authorization, 'Bearer secret-tok-123')
	assert.equal(calls[1].init.headers.Authorization, 'Bearer secret-tok-123')
	assert.equal(calls[1].init.headers['Content-Type'], 'application/json')
	assert.equal(calls[2].init.headers, undefined)
})

test('OBS Layout: skipSlots override, standalone scene audio rules, and Display Library broadcast live controls', async () => {
	const requests = []
	const self = {
		state: {
			online: true,
			timers: {},
			goals: [],
			rules: [],
			pages: {},
			slideshows: [],
			videos: [],
			cutouts: [],
			overlayVisibility: [],
			variableSets: [],
			speakers: [],
			obsLayout: {
				layouts: [{ id: 'layout-main', name: 'Main Gameplay', sceneName: 'Gameplay' }],
				sourceSlots: [],
				sourcePools: [],
				sourceSlotPresets: [{ id: 'preset-a', name: 'Duo', assignments: [] }],
				sceneAudioRules: [
					{ id: 'rule-brb', name: 'Mute Mics on BRB', sceneName: 'BRB', enabled: true },
				],
			},
			variableDisplays: [
				{ id: 'lt-1', kind: 'lower-third', name: 'Host Lower Third' },
				{ id: 'qt-1', kind: 'quote-card', name: 'Featured Quote' },
				{ id: 'sb-1', kind: 'status-bug', name: 'Live Bug' },
				{ id: 'sc-1', kind: 'score-bug', name: 'Match Score', scoreBug: { sideA: { score: 0 }, sideB: { score: 0 } } },
				{ id: 'sp-1', kind: 'splits', name: 'Run Splits' },
				{ id: 'tl-1', kind: 'timeline', name: 'Run of Show' },
				{ id: 'cm-1', kind: 'comparison', name: 'Head to Head' },
				{ id: 'ck-1', kind: 'clock', name: 'Studio Clock', clock: { mode: 'digital' } },
				{ id: 'spk-1', kind: 'speaker-badge', name: 'Guest Badge' },
			],
			bingoDisplays: [],
			checklistDisplays: [{ id: 'chk-1', kind: 'checklist', name: 'Show Checklist' }],
			carouselDisplays: [{ id: 'car-1', kind: 'carousel', name: 'Sponsor Carousel' }],
			carouselState: { 'car-1': { paused: true, index: 1 } },
			broadcastState: {
				'lt-1': { visible: true, index: 1 },
				'sb-1': { visible: true, index: 2 },
				'sc-1': { scoreA: 3, scoreB: 2, seriesA: 1, seriesB: 0, roundLabel: 'FINALS' },
				'sp-1': { activeIndex: 3 },
				'ck-1': { visible: false, mode: 'analog' },
			},
		},
		api: {
			request: async (path, opts = {}) => {
				requests.push({ path, opts })
				return { ok: true }
			},
			displayLiveAction: async (id, action, body = {}) => {
				requests.push({ path: `/api/variable-displays/${id}/live/${action}`, opts: { method: 'POST', body } })
				return { ok: true }
			},
			displaySpeakerUpdate: async (id, patch = {}) => {
				requests.push({ path: `/api/variable-displays/${id}/speaker`, opts: { method: 'POST', body: patch } })
				return { ok: true }
			},
		},
		async parseVariablesInString(v) {
			return v
		},
		setActionDefinitions(defs) {
			this.actions = defs
		},
		setFeedbackDefinitions(defs) {
			this.feedbacks = defs
		},
		setVariableDefinitions(defs) {
			this.variableDefinitions = defs
		},
		setVariableValues(vals) {
			this.variableValues = vals
		},
		checkFeedbacks() {},
		async poll() {},
		log() {},
	}

	defineActions(self)
	await defineFeedbacks(self)
	defineVariables(self)
	updateVariables(self)

	// OBS Layout apply with skipSlots + scene audio rule toggle + feedback
	await self.actions.obs_layout_apply.callback({
		options: { sceneFilter: '', layout: 'layout-main', durationMs: 0, skipSlots: true },
	})
	assert.deepEqual(requests.at(-1), {
		path: '/api/obs-layout/layouts/apply',
		opts: { method: 'POST', body: { id: 'layout-main', skipSlots: true } },
	})

	await self.actions.obs_layout_slot_preset_apply.callback({
		options: { preset: 'preset-a', skipAudio: true },
	})
	assert.deepEqual(requests.at(-1), {
		path: '/api/obs-layout/source-slot-presets/apply',
		opts: { method: 'POST', body: { id: 'preset-a', skipAudio: true } },
	})

	assert.equal(self.feedbacks.obs_scene_audio_rule_enabled.callback({ options: { rule: 'rule-brb' } }), true)
	await self.actions.obs_layout_scene_audio_rule_toggle.callback({
		options: { rule: 'rule-brb', mode: 'disable' },
	})
	assert.deepEqual(requests.at(-1), {
		path: '/api/obs-layout/scene-audio-rules/toggle',
		opts: { method: 'POST', body: { id: 'rule-brb', mode: 'disable' } },
	})

	// Checklist toggle sends `done`
	await self.actions.display_checklist_control.callback({
		options: { display: 'chk-1', action: 'toggle', index: 2, checked: 'true' },
	})
	assert.deepEqual(requests.at(-1), {
		path: '/api/variable-displays/chk-1/checklist/toggle',
		opts: { method: 'POST', body: { index: 2, done: true } },
	})

	// All 9 broadcast/timing/speaker Display Library actions
	await self.actions.display_lower_third_control.callback({
		options: { display: 'lt-1', action: 'cue', headline: 'Breaking News', kicker: 'Live Now', tag: 'LIVE' },
	})
	assert.deepEqual(requests.at(-1).opts.body, { headline: 'Breaking News', kicker: 'Live Now', tag: 'LIVE' })

	await self.actions.display_quote_card_control.callback({
		options: { display: 'qt-1', action: 'next' },
	})
	assert.equal(requests.at(-1).path, '/api/variable-displays/qt-1/live/next')

	await self.actions.display_status_bug_control.callback({
		options: { display: 'sb-1', action: 'state', index: 2 },
	})
	assert.deepEqual(requests.at(-1), {
		path: '/api/variable-displays/sb-1/live/state',
		opts: { method: 'POST', body: { index: 2 } },
	})

	await self.actions.display_score_bug_control.callback({
		options: { display: 'sc-1', action: 'score', side: 'b', valueMode: 'delta', amount: 1 },
	})
	assert.deepEqual(requests.at(-1), {
		path: '/api/variable-displays/sc-1/live/score',
		opts: { method: 'POST', body: { side: 'b', delta: 1 } },
	})

	await self.actions.display_splits_control.callback({
		options: { display: 'sp-1', action: 'split' },
	})
	assert.equal(requests.at(-1).path, '/api/variable-displays/sp-1/live/split')

	await self.actions.display_timeline_control.callback({
		options: { display: 'tl-1', action: 'jump', index: 4 },
	})
	assert.deepEqual(requests.at(-1), {
		path: '/api/variable-displays/tl-1/live/jump',
		opts: { method: 'POST', body: { index: 4 } },
	})

	await self.actions.display_comparison_control.callback({
		options: { display: 'cm-1', action: 'left', entry: 'mario' },
	})
	assert.deepEqual(requests.at(-1), {
		path: '/api/variable-displays/cm-1/live/left',
		opts: { method: 'POST', body: { entry: 'mario' } },
	})

	await self.actions.display_clock_control.callback({
		options: { display: 'ck-1', action: 'mode', mode: 'analog' },
	})
	assert.deepEqual(requests.at(-1), {
		path: '/api/variable-displays/ck-1/live/mode',
		opts: { method: 'POST', body: { mode: 'analog' } },
	})

	await self.actions.display_speaker_badge_update.callback({
		options: { display: 'spk-1', name: 'Alex', inputName: 'Guest Mic', showEq: 'true' },
	})
	assert.deepEqual(requests.at(-1), {
		path: '/api/variable-displays/spk-1/speaker',
		opts: { method: 'POST', body: { name: 'Alex', inputName: 'Guest Mic', showEq: true } },
	})

	// Feedbacks & dynamic variables for live displays
	assert.equal(self.feedbacks.display_live_visible.callback({ options: { display: 'lt-1' } }), true)
	assert.equal(self.feedbacks.display_live_visible.callback({ options: { display: 'ck-1' } }), false)
	assert.equal(self.feedbacks.display_status_bug_index.callback({ options: { display: 'sb-1', index: 2 } }), true)
	assert.equal(self.feedbacks.display_status_bug_index.callback({ options: { display: 'sb-1', index: 0 } }), false)
	assert.equal(self.feedbacks.display_carousel_paused.callback({ options: { display: 'car-1' } }), true)

	assert.equal(self.variableValues.display_match_score_score_a, '3')
	assert.equal(self.variableValues.display_match_score_score_b, '2')
	assert.equal(self.variableValues.display_match_score_round, 'FINALS')
	assert.equal(self.variableValues.display_host_lower_third_visible, 'yes')
	assert.equal(self.variableValues.display_host_lower_third_index, '2')
	assert.equal(self.variableValues.display_studio_clock_visible, 'no')
	assert.equal(self.variableValues.display_studio_clock_mode, 'analog')
	assert.equal(self.variableValues.display_run_splits_index, '4')

	// choiceSignature tracks sceneAudioRules and variableDisplays
	const sig1 = choiceSignature(self.state)
	self.state.obsLayout.sceneAudioRules[0].enabled = false
	const sig2 = choiceSignature(self.state)
	assert.notEqual(sig1, sig2)
})
