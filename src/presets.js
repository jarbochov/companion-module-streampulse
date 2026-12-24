const statusPresets = require('./presets/status')
const timerPresets = require('./presets/timers')
const alertPresets = require('./presets/alerts')
const highlightPresets = require('./presets/highlights')
const musicPresets = require('./presets/music')
const chatPresets = require('./presets/chat')
const milestonePresets = require('./presets/milestones')
const randomizerPresets = require('./presets/randomizer')
const mediaPresets = require('./presets/media')
const pollPresets = require('./presets/polls')
const matchupPresets = require('./presets/matchup')
const tournamentPresets = require('./presets/tournaments')
const tierListPresets = require('./presets/tier-list')
const triviaPresets = require('./presets/trivia')
const variableSetPresets = require('./presets/variable-sets')
const creditSuitePresets = require('./presets/credit-suite')
const operatorPresets = require('./presets/operator')
const multiplayerBingoPresets = require('./presets/multiplayer-bingo')
const { speakerPresets } = require('./speakers')

module.exports = function (self) {
	self.setPresetDefinitions({
		...statusPresets(),
		...timerPresets(),
		...alertPresets(),
		...highlightPresets(),
		...musicPresets(),
		...chatPresets(),
		...milestonePresets(),
		...randomizerPresets(),
		...mediaPresets(),
		...pollPresets(),
		...matchupPresets(),
		...tournamentPresets(),
		...tierListPresets(),
		...speakerPresets(self),
		...triviaPresets(),
		...variableSetPresets(self),
		...creditSuitePresets(),
		...operatorPresets(self),
		...multiplayerBingoPresets(),
		...Object.fromEntries(['tree', 'focus', 'match'].map((display) => [`poll_dynamic_${display}`, {
			type: 'button',
			category: 'Polls & Trivia',
			name: `Poll Tournament: ${display} view`,
			style: { text: `POLL\\n${display.toUpperCase()}`, size: '12', color: 0xffffff, bgcolor: 0x333333 },
			steps: [{ down: [{ actionId: 'poll_tournament_dynamic_view', options: {
				display, dynamicSection: 'no_change', followActive: 'no_change', targetMatchId: '',
			} }], up: [] }],
			feedbacks: [{ feedbackId: 'poll_tournament_dynamic_view_active', options: { display }, style: { bgcolor: 0x1a73e8 } }],
		}])),
	})
}
