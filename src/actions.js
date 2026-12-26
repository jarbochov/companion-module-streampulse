const alertActions = require('./actions/alerts')
const overlayActions = require('./actions/overlays')
const tierListActions = require('./actions/tier-list')
const triviaActions = require('./actions/trivia')
const pollActions = require('./actions/polls')
const matchupActions = require('./actions/matchup')
const tournamentActions = require('./actions/tournaments')
const randomizerActions = require('./actions/randomizer')
const chatActions = require('./actions/chat')
const variableActions = require('./actions/variables')
const variableSetActions = require('./actions/variable-sets')
const timerGoalActions = require('./actions/timers-goals')
const productionActions = require('./actions/production')
const { speakerActions } = require('./speakers')
const obsStudioActions = require('./actions/obs-studios')
const creditSuiteActions = require('./actions/credit-suite')
const operatorActions = require('./actions/operator')
const multiplayerBingoActions = require('./actions/multiplayer-bingo')
const displayActions = require('./actions/displays')
const { sourceStateActions } = require('./source-states')

module.exports = function (self) {
	const run = (fn) => async () => {
		try {
			await fn()
			self.poll()
		} catch (err) {
			self.log('error', err.message)
		}
	}

	const obsActions = obsStudioActions(self, run)
	const { poll_tournament_dynamic_view, ...legacyTournamentActions } = tournamentActions(self, run)
	const { schedule_metadata_override, ...legacyProductionActions } = productionActions(self, run)
	const obsCategory = (prefix) =>
		Object.fromEntries(Object.entries(obsActions).filter(([, action]) => action.name.startsWith(`${prefix}:`)))
	const otherObsActions = Object.fromEntries(
		Object.entries(obsActions).filter(([, action]) => !/^OBS (Border|Pattern|Layout):/.test(action.name)),
	)

	self.setActionDefinitions({
		...alertActions(self, run),
		...overlayActions(self, run),
		...tierListActions(self, run),
		...pollActions(self, run),
		poll_tournament_dynamic_view,
		poll_tournament_voting_rule: {
			name: 'Poll Tournament: Set voting rule',
			description: 'Enable or disable bare numbers, natural keywords, or vote replacement for the current and future match votes.',
			options: [
				{ id: 'rule', type: 'dropdown', label: 'Rule', default: 'numberVoting', choices: [
					{ id: 'numberVoting', label: 'Bare numbers' }, { id: 'keywordVoting', label: 'Natural keywords' },
					{ id: 'allowVoteChange', label: 'Allow vote changes' },
				] },
				{ id: 'enabled', type: 'checkbox', label: 'Enabled', default: true },
			],
			callback: async ({ options }) => run(() => self.api.tournamentPost('/settings', {
				[options.rule]: Boolean(options.enabled),
			}, true))(),
		},
		...matchupActions(self, run),
		...legacyTournamentActions,
		...randomizerActions(self, run),
		...chatActions(self, run),
		...variableActions(self, run),
		...timerGoalActions(self, run),
		...legacyProductionActions,
		...speakerActions(self),
		...triviaActions(self, run),
		...variableSetActions(self, run),
		...obsCategory('OBS Border'),
		...obsCategory('OBS Pattern'),
		...obsCategory('OBS Layout'),
		...sourceStateActions(self, run),
		...otherObsActions,
		...creditSuiteActions(self, run),
		...operatorActions(self, run),
		...multiplayerBingoActions(self, run),
		...displayActions(self, run),
		schedule_metadata_override,
	})
}
