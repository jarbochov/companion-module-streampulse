const assert = require('node:assert/strict')
const { test } = require('node:test')
const defineActions = require('../src/actions')
const defineFeedbacks = require('../src/feedbacks')
const { updateVariables } = require('../src/variables')
const { StreamPulseApi } = require('../src/api')

test('Race controls address each selected runner without one-based competitor ambiguity', async () => {
	const calls = []
	const api = new StreamPulseApi('localhost', 3000)
	api.request = async (path, options) => {
		calls.push({ path, ...options })
		return { status: 'ok' }
	}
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
		},
		api,
		setActionDefinitions(actions) {
			this.actions = actions
		},
		poll() {},
		log(level, message) {
			assert.fail(`${level}: ${message}`)
		},
	}
	defineActions(self)
	for (const action of ['finish', 'toggle', 'reset']) {
		for (const runner of [0, 1, 2, 3]) {
			await self.actions.matchup_runner.callback({ options: { action, runner } })
			assert.deepEqual(calls.at(-1), {
				path: `/api/matchup/clock/race/${action}`,
				method: 'POST',
				body: { index: runner },
			})
		}
	}
})

test('Versus Variable Set sync/follow actions, feedback, and variables stay aligned', async () => {
	const calls = []
	const api = new StreamPulseApi('localhost', 3000)
	api.request = async (path, options) => {
		calls.push({ path, ...options })
		return { status: 'ok' }
	}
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
			matchup: {
				variableSetsEnabled: true,
				variableSource: { enabled: true, setId: 'lineup' },
				competitors: [],
				clock: { enabled: false },
			},
		},
		api,
		setActionDefinitions(actions) {
			this.actions = actions
		},
		setFeedbackDefinitions(feedbacks) {
			this.feedbacks = feedbacks
		},
		setVariableDefinitions() {},
		setVariableValues(vals) {
			this.variableValues = vals
		},
		poll() {},
		log(level, message) {
			assert.fail(`${level}: ${message}`)
		},
	}
	defineActions(self)
	defineFeedbacks(self)

	await self.actions.matchup_general.callback({ options: { action: '/variable-source/sync' } })
	assert.deepEqual(calls.at(-1), { path: '/api/matchup/variable-source/sync', method: 'POST', body: {} })
	await self.actions.matchup_general.callback({ options: { action: 'var_follow_toggle' } })
	assert.deepEqual(calls.at(-1), { path: '/api/matchup/variable-source/follow', method: 'POST', body: { enabled: 'toggle' } })
	await self.actions.matchup_general.callback({ options: { action: 'var_follow_on' } })
	assert.deepEqual(calls.at(-1), { path: '/api/matchup/variable-source/follow', method: 'POST', body: { enabled: true } })
	await self.actions.matchup_general.callback({ options: { action: 'var_follow_off' } })
	assert.deepEqual(calls.at(-1), { path: '/api/matchup/variable-source/follow', method: 'POST', body: { enabled: false } })

	assert.equal(self.feedbacks.matchup_variable_follow.callback({}), true)
	updateVariables(self)
	assert.equal(self.variableValues.matchup_variable_set, 'lineup')
	assert.equal(self.variableValues.matchup_variable_follow, 'on')

	self.state.matchup.variableSetsEnabled = false
	assert.equal(self.feedbacks.matchup_variable_follow.callback({}), false)
	updateVariables(self)
	assert.equal(self.variableValues.matchup_variable_set, '')
	assert.equal(self.variableValues.matchup_variable_follow, 'off')
})
