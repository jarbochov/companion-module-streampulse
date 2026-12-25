const assert = require('node:assert/strict')
const { test } = require('node:test')
const { StreamPulseApi } = require('../src/api')
const defineActions = require('../src/actions')
const defineFeedbacks = require('../src/feedbacks')
const definePresets = require('../src/presets')
const { defineVariables, updateVariables } = require('../src/variables')

const sets = () => [
	{
		id: 'casters',
		name: 'Casters',
		slotsCount: 2,
		roster: [
			{ id: 'alex', label: 'Alex' },
			{ id: 'sam', label: 'Sam' },
		],
		slots: ['alex', 'sam'],
		activeEntry: '',
		rotation: { enabled: true, entryId: 'sam' },
	},
	{ id: 'guest', name: 'Guest', slotsCount: 0, roster: [{ id: 'lee', label: 'Lee' }], slots: [], activeEntry: 'lee' },
]
function mock() {
	const self = {
		state: {
			timers: {},
			goals: [],
			rules: [],
			pages: {},
			slideshows: [],
			videos: [],
			cutouts: [],
			overlayVisibility: [],
			status: null,
			alerts: null,
			variableSets: sets(),
		},
		calls: [],
		api: {
			async variableSetControl(...args) {
				self.calls.push(args)
			},
			async variableSetDirectoryOrder(body) {
				self.calls.push(['directory', 'order', body])
			},
		},
		async parseVariablesInString(value) {
			return value.replace('$(test:entry)', 'Alex')
		},
		setActionDefinitions(value) {
			self.actions = value
		},
		setFeedbackDefinitions(value) {
			self.feedbacks = value
		},
		setPresetDefinitions(value) {
			self.presets = value
		},
		setVariableDefinitions(value) {
			self.definitions = value
		},
		setVariableValues(value) {
			self.values = value
		},
		async poll() {
			self.polls = (self.polls || 0) + 1
		},
		log(level, message) {
			throw new Error(`${level}: ${message}`)
		},
	}

	return self
}

test('group-qualified variable labels refresh without changing action identities or adding duplicate IDs', () => {
	const self = mock()
	self.state.status = { customVars: [{ name: 'accent', key: 'theme.accent', value: '#123456' }] }
	updateVariables(self)
	assert.equal(self.definitions.find((v) => v.variableId === 'var_accent').name, 'StreamPulse variable: theme.accent')
	assert.equal(self.values.var_accent, '#123456')
	self.state.status = { customVars: [{ name: 'accent', key: 'broadcast.accent', value: '#123456' }] }
	updateVariables(self)
	assert.equal(
		self.definitions.find((v) => v.variableId === 'var_accent').name,
		'StreamPulse variable: broadcast.accent',
	)
	assert.equal(self.definitions.filter((v) => v.variableId === 'var_accent').length, 1)
	self.state.status = { customVars: [{ name: 'accent', key: 'accent', value: '#123456' }] }
	updateVariables(self)
	assert.equal(self.definitions.find((v) => v.variableId === 'var_accent').name, 'StreamPulse variable: accent')
})

test('Variable Set API encodes IDs and sends JSON without altering empty entries', async () => {
	const api = new StreamPulseApi('localhost', 3000)
	const calls = []
	api.request = async (...args) => {
		calls.push(args)
		return { sets: [] }
	}
	await api.variableSets()
	await api.variableSetControl('set / one', 'assign', { slot: 'Left', entry: '' })
	await api.variableSetControl('set / one', 'rotation/next')
	assert.deepEqual(calls, [
		['/api/variables'],
		['/api/variables/sets/set%20%2F%20one/assign', { method: 'POST', body: { slot: 'Left', entry: '' } }],
		['/api/variables/sets/set%20%2F%20one/rotation/next', { method: 'POST', body: {} }],
	])
})

test('Variable Set discovery falls back for older variable responses', async () => {
	const api = new StreamPulseApi('localhost', 3000)
	const calls = []
	api.request = async (path) => {
		calls.push(path)
		return path === '/api/variables' ? { variables: [] } : { sets: [{ id: 'legacy' }] }
	}
	assert.deepEqual(await api.variableSets(), { sets: [{ id: 'legacy' }] })
	assert.deepEqual(calls, ['/api/variables', '/api/variables/sets'])
})

test('tracker actions select discovered fields and items and address entry, slot or all owners', async () => {
	const self = mock()
	self.state.variableSets[0].fields = [{ id: 'progress', label: 'Progress', type: 'checklist', targetSet: 'games' }]
	self.state.variableSets.push({
		id: 'games',
		name: 'Games',
		roster: [{ id: 'game/1', label: 'First game' }],
	})
	defineActions(self)
	const item = JSON.stringify(['casters', 'progress', 'game/1'])
	const tracker = JSON.stringify(['casters', 'progress'])
	assert.deepEqual(self.actions.variable_set_tracker_set.options[0].choices, [
		{ id: item, label: 'Casters / Progress / First game' },
	])
	assert.deepEqual(self.actions.variable_set_tracker_reset.options[0].choices, [
		{ id: tracker, label: 'Casters / Progress' },
	])
	const invoke = (id, options) => self.actions[`variable_set_tracker_${id}`].callback({ options })
	await invoke('set', { tracker: item, scope: 'entry', owner: '$(test:entry)', value: '2' })
	await invoke('step', { tracker: item, scope: 'slot', owner: 'Left', delta: '-1' })
	await invoke('toggle', { tracker: item, scope: 'entry', owner: 'alex' })
	await invoke('reset', { tracker, scope: 'slot', owner: '2' })
	await invoke('reset', { tracker, scope: 'all', owner: 'ignored' })
	assert.deepEqual(self.calls, [
		['casters', 'checklist/set', { field: 'progress', target: 'game/1', entry: 'Alex', value: 2 }],
		['casters', 'checklist/step', { field: 'progress', target: 'game/1', slot: 'Left', delta: -1 }],
		['casters', 'checklist/toggle', { field: 'progress', target: 'game/1', entry: 'alex' }],
		['casters', 'checklist/reset', { field: 'progress', slot: '2' }],
		['casters', 'checklist/reset', { field: 'progress', all: true }],
	])
	assert.equal(self.polls, 5)
})

test('entry actions target one field or property and support atomic steps and guarded roster changes', async () => {
	const self = mock()
	self.state.variableSets[0].fields = [
		{ id: 'score', label: 'Score', type: 'number' },
		{ key: 'wins', label: 'Wins', type: 'counter' },
		{ id: 'team', label: 'Team', type: 'ref' },
		{ key: 'lineup', label: 'Lineup', type: 'ref_list' },
		{ id: 'progress', label: 'Progress', type: 'checklist' },
	]
	defineActions(self)
	const field = (kind, id) => JSON.stringify(['casters', kind, id])
	const choices = self.actions.variable_set_entry_set.options[0].choices
	assert.ok(choices.some((choice) => choice.id === field('field', 'team')))
	assert.ok(choices.some((choice) => choice.id === field('property', 'enabled')))
	assert.ok(!choices.some((choice) => choice.id === field('field', 'progress')))
	assert.deepEqual(self.actions.variable_set_entry_step.options[0].choices, [
		{ id: field('field', 'score'), label: 'Casters / Score' },
		{ id: field('field', 'wins'), label: 'Casters / Wins' },
	])
	const invoke = (id, options) => self.actions[`variable_set_entry_${id}`].callback({ options })
	await invoke('set', { field: field('field', 'team'), entry: '$(test:entry)', format: 'text', value: 'blue' })
	await invoke('set', {
		field: field('property', 'enabled'),
		entry: 'alex',
		format: 'json',
		value: 'false',
		expected: 'true',
	})
	await invoke('set', {
		field: field('field', 'lineup'),
		entry: 'alex',
		format: 'json',
		value: '["one","two"]',
		expected: '["old"]',
	})
	await invoke('step', { field: field('field', 'score'), entry: 'alex', delta: '-1.5', expected: '3' })
	await invoke('add', { set: 'casters', entry: 'new', label: 'New', details: '{"values":{"score":2},"inGroup":false}' })
	await invoke('remove', { set: 'casters', entry: 'new', confirm: true, expected: '{"id":"new"}' })
	assert.deepEqual(self.calls, [
		['casters', 'entry/set', { entry: 'Alex', field: 'team', value: 'blue' }],
		['casters', 'entry/set', { entry: 'alex', property: 'enabled', value: false, expected: true }],
		['casters', 'entry/set', { entry: 'alex', field: 'lineup', value: ['one', 'two'], expected: ['old'] }],
		['casters', 'entry/step', { entry: 'alex', field: 'score', delta: -1.5, expected: '3' }],
		['casters', 'entry/add', { entry: { id: 'new', label: 'New', values: { score: 2 }, inGroup: false } }],
		['casters', 'entry/remove', { entry: 'new', expected: { id: 'new' } }],
	])
	await assert.rejects(invoke('remove', { set: 'casters', entry: 'alex', confirm: false }), /Confirm entry removal/)
	await assert.rejects(
		invoke('set', { field: field('field', 'team'), entry: 'alex', format: 'json', value: '{' }),
		/valid JSON/,
	)
	await assert.rejects(
		invoke('step', { field: field('field', 'score'), entry: 'alex', delta: '' }),
		/Change must be a number/,
	)
	assert.equal(self.calls.length, 6)
})

test('entry updates preserve typed arrays and whole-entry expectations while scalar fields use stored strings', async () => {
	const self = mock()
	self.state.variableSets[0].fields = [
		{ key: 'score', type: 'counter' },
		{ key: 'visible', type: 'toggle' },
		{ key: 'lineup', type: 'ref_list' },
		{ key: 'progress', type: 'checklist' },
	]
	defineActions(self)
	const field = (kind, key) => JSON.stringify(['casters', kind, key])
	const invoke = (id, options) => self.actions[`variable_set_entry_${id}`].callback({ options })
	await invoke('set', { field: field('field', 'score'), entry: 'alex', format: 'json', value: '4', expected: '3' })
	await invoke('set', {
		field: field('field', 'visible'),
		entry: 'alex',
		format: 'json',
		value: 'false',
		expected: 'true',
	})
	await invoke('set', {
		field: field('property', 'inGroup'),
		entry: 'alex',
		format: 'text',
		value: 'false',
		expected: '"true"',
	})
	const expected = { id: 'alex', label: 'Alex', enabled: true, inGroup: false, values: { score: '4' } }
	await invoke('update', {
		set: 'casters',
		entry: 'alex',
		patch: '{"values":{"score":5,"visible":true,"lineup":["sam","alex"],"progress":{"badge":2}},"enabled":"false"}',
		expected: JSON.stringify(expected),
	})
	assert.deepEqual(self.calls, [
		['casters', 'entry/set', { entry: 'alex', field: 'score', value: '4', expected: '3' }],
		['casters', 'entry/set', { entry: 'alex', field: 'visible', value: 'false', expected: 'true' }],
		['casters', 'entry/set', { entry: 'alex', property: 'inGroup', value: false, expected: true }],
		[
			'casters',
			'entry/update',
			{
				entry: 'alex',
				patch: {
					values: { score: '5', visible: 'true', lineup: ['sam', 'alex'], progress: { badge: 2 } },
					enabled: false,
				},
				expected,
			},
		],
	])
	const before = self.calls.length
	for (const patch of ['[]', '{"id":"other"}', '{"values":null}', '{"values":{"lineup":[1]}}', '{"tiers":{}}']) {
		await assert.rejects(invoke('update', { set: 'casters', entry: 'alex', patch }))
	}
	await assert.rejects(
		invoke('update', { set: 'casters', entry: 'alex', patch: '{}', expected: '[]' }),
		/must be an object/,
	)
	await assert.rejects(
		invoke('set', { field: field('property', 'enabled'), entry: 'alex', format: 'text', value: 'maybe' }),
		/true or false/,
	)
	assert.equal(self.calls.length, before, 'Invalid typed values must not send an action')
})

test('entry API transports structured values unchanged and retains conflict and dependency details', async () => {
	const originalFetch = global.fetch
	const calls = []
	let status = 200
	let result = { id: 'casters', roster: [] }
	global.fetch = async (url, options) => {
		calls.push([url, options.method, JSON.parse(options.body), options.headers])
		return { ok: status < 400, status, text: async () => JSON.stringify(result) }
	}
	try {
		const api = new StreamPulseApi('localhost', 3000)
		const body = {
			entry: 'alex',
			patch: { values: { lineup: ['sam', 'alex'] }, enabled: false },
			expected: { id: 'alex', values: { lineup: ['alex', 'sam'] } },
		}
		assert.deepEqual(await api.variableSetControl('show / one', 'entry/update', body), result)
		assert.deepEqual(calls[0], [
			'http://localhost:3000/api/variables/sets/show%20%2F%20one/entry/update',
			'POST',
			body,
			{ 'Content-Type': 'application/json' },
		])
		status = 409
		result = { error: 'Changed elsewhere', code: 'conflict', current: '5' }
		await assert.rejects(
			api.variableSetControl('casters', 'entry/set', { entry: 'alex', field: 'score', value: '4', expected: '3' }),
			(error) => error.status === 409 && error.code === 'conflict' && error.current === '5',
		)
		result = {
			error: 'Remove references first',
			code: 'dependencies',
			dependencies: [{ kind: 'display', id: 'cards', label: 'Guest cards' }],
		}
		await assert.rejects(
			api.variableSetControl('casters', 'entry/remove', { entry: 'alex' }),
			(error) => error.status === 409 && error.dependencies[0].label === 'Guest cards',
		)
	} finally {
		global.fetch = originalFetch
	}
})

test('Variable Set actions use discovered choices and correct command payloads', async () => {
	const self = mock()
	defineActions(self)
	assert.deepEqual(self.actions.variable_set_assign.options[0].choices, [
		{ id: 'casters', label: 'Casters' },
		{ id: 'guest', label: 'Guest' },
	])
	const invoke = async (id, options) =>
		self.actions[`variable_set_${id}`].callback({ options: { set: 'casters', ...options } })
	await invoke('assign', { slot: 'Left', entry: '$(test:entry)' })
	await invoke('assign', { slot: '1', entry: '' })
	await invoke('clear', { slot: 'all' })
	await invoke('next', { slot: '2' })
	await invoke('prev', { slot: 'Left' })
	await invoke('advance', { mode: 'page' })
	await invoke('rewind', { mode: 'shift' })
	await invoke('swap', { from: '1', to: '2' })
	await invoke('entry_toggle', { entry: 'alex', enabled: 'toggle' })
	await invoke('entry_toggle', { entry: 'sam', enabled: 'false' })
	await invoke('queue_add', { slot: '2', entry: 'alex' })
	await invoke('queue_remove', { slot: '2', index: '0' })
	await invoke('queue_clear', { slot: 'all' })
	for (const action of ['start', 'stop', 'toggle', 'next', 'prev']) await invoke(`rotation_${action}`, {})
	await invoke('rotation_configure', { intervalSeconds: 20, mode: 'random' })
	assert.deepEqual(
		self.calls.map(([, action, body]) => [action, body]),
		[
			['assign', { slot: 'Left', entry: 'Alex' }],
			['assign', { slot: '1', entry: '' }],
			['clear', { slot: 'all' }],
			['next', { slot: '2' }],
			['prev', { slot: 'Left' }],
			['advance', { mode: 'page' }],
			['rewind', { mode: 'shift' }],
			['swap', { from: '1', to: '2' }],
			['entry/toggle', { entry: 'alex' }],
			['entry/toggle', { entry: 'sam', enabled: false }],
			['queue/add', { slot: '2', entry: 'alex' }],
			['queue/remove', { slot: '2', index: '0' }],
			['queue/clear', { slot: 'all' }],
			...['start', 'stop', 'toggle', 'next', 'prev'].map((action) => [`rotation/${action}`, {}]),
			['rotation', { intervalSeconds: 20, mode: 'random' }],
		],
	)
	assert.equal(self.polls, self.calls.length)
})

test('Variable Set values, definitions, feedbacks and presets follow shape and state', async () => {
	const self = mock()
	defineVariables(self)
	updateVariables(self)
	await defineFeedbacks(self)
	definePresets(self)
	assert.ok(Array.isArray(self.definitions))
	assert.deepEqual(Object.fromEntries(Object.entries(self.values).filter(([id]) => id.startsWith('set_'))), {
		set_casters_ordering: 'manual',
		set_casters_rotation: 'on',
		set_casters_rotation_entry: 'Sam',
		set_casters_active: 'Alex',
		set_casters_slot1: 'Alex',
		set_casters_slot2: 'Sam',
		set_guest_rotation: 'off',
		set_guest_ordering: 'manual',
		set_guest_rotation_entry: '',
		set_guest_active: 'Lee',
	})
	const active = (set, entry, source = 'any') =>
		self.feedbacks.variable_set_entry_active.callback({ options: { set, entry, source } })
	assert.equal(self.feedbacks.variable_set_rotating.callback({ options: { set: 'guest' } }), false)
	assert.equal(self.feedbacks.variable_set_rotating.callback({ options: { set: 'casters' } }), true)
	assert.equal(self.feedbacks.variable_set_ordering.callback({ options: { set: 'casters', mode: 'manual' } }), true)
	assert.equal(self.feedbacks.variable_set_ordering.callback({ options: { set: 'missing', mode: 'manual' } }), false)
	assert.equal(active('casters', 'sam', 'rotation'), true)
	assert.equal(active('casters', 'Alex', 'slots'), true)
	assert.equal(active('casters', 'Alex', 'rotation'), false)
	assert.equal(active('guest', 'lee', 'active'), true)
	assert.equal(active('guest', '', 'any'), false)
	assert.equal(active('guest', 'lee', 'rotation'), false)
	assert.equal(active('missing', 'lee'), false)
	assert.equal(self.presets.variable_set_rotation_casters.steps[0].down[0].actionId, 'variable_set_rotation_toggle')
	self.state.variableSets[0].name = 'Renamed'
	self.state.variableSets[0].slotsCount = 1
	self.state.variableSets[0].slots = ['unknown']
	self.state.variableSets[0].rotation.entryId = ''
	self.state.variableSets.pop()
	updateVariables(self)
	assert.equal(self.values.set_casters_slot1, '')
	assert.equal(self.values.set_casters_rotation_entry, '')
	assert.ok(self.definitions.some((def) => def.variableId === 'set_casters_active' && def.name.includes('Renamed')))
	assert.ok(
		!self.definitions.some((def) => def.variableId === 'set_casters_slot2' || def.variableId === 'set_guest_active'),
	)
})

test('Variable Set ordering actions send independent set and directory commands', async () => {
	const self = mock()
	defineActions(self)
	await self.actions.variable_set_order_mode.callback({ options: { set: 'casters', mode: 'recent' } })
	await self.actions.variable_set_order_move.callback({
		options: { set: 'casters', kind: 'roster', from: 'sam', to: 'alex' },
	})
	await self.actions.variable_set_directory_order_mode.callback({ options: { mode: 'name' } })
	await self.actions.variable_set_directory_order_move.callback({ options: { from: 'guest', to: 'casters' } })
	assert.deepEqual(self.calls, [
		['casters', 'order', { mode: 'recent' }],
		['casters', 'order', { kind: 'roster', from: 'sam', to: 'alex' }],
		['directory', 'order', { mode: 'name' }],
		['directory', 'order', { from: 'guest', to: 'casters' }],
	])
})

test('Variable Set IDs preserve consecutive underscores in variable names', () => {
	const self = mock()
	self.state.variableSets = [
		{ id: 'team_one', slotsCount: 0, roster: [{ id: 'a', label: 'A' }], activeEntry: 'a' },
		{ id: 'team__one', slotsCount: 0, roster: [{ id: 'b', label: 'B' }], activeEntry: 'b' },
	]
	updateVariables(self)
	assert.equal(self.values.set_team_one_active, 'A')
	assert.equal(self.values.set_team__one_active, 'B')
	assert.ok(self.definitions.some((def) => def.variableId === 'set_team__one_active'))
})
