function displayChoices(displays, emptyLabel) {
	const list = Array.isArray(displays) ? displays : []
	return list.length
		? list.map((d) => ({ id: d.id, label: d.name || d.id }))
		: [{ id: '', label: emptyLabel }]
}

function displaysByKind(state, kinds, emptyLabel) {
	const kindSet = new Set(Array.isArray(kinds) ? kinds : [kinds])
	const list = (state?.variableDisplays || []).filter((d) => d && kindSet.has(d.kind || d.type))
	return displayChoices(list, emptyLabel)
}

function bingoDisplayChoices(displays) {
	return displayChoices(displays, '(no bingo displays found)')
}

function checklistDisplayChoices(displays) {
	return displayChoices(displays, '(no checklist displays found)')
}

function carouselDisplayChoices(displays) {
	return displayChoices(displays, '(no carousel displays found)')
}

function liveVisibleDisplayChoices(state) {
	return displaysByKind(state, ['lower-third', 'quote-card', 'status-bug', 'clock'], '(no broadcast displays found)')
}

function statusBugDisplayChoices(state) {
	return displaysByKind(state, 'status-bug', '(no status bug displays found)')
}

async function resolveDisplayId(self, options, label) {
	const custom = (await self.parseVariablesInString(String(options.customDisplay || ''))).trim()
	const displayId = custom || String(options.display || '').trim()
	if (!displayId) throw new Error(`Select a ${label} display or provide a display ID`)
	return displayId
}

module.exports = function (self, run) {
	const choices = bingoDisplayChoices(self.state.bingoDisplays)
	const checklistChoices = checklistDisplayChoices(self.state.checklistDisplays)
	const carouselChoices = carouselDisplayChoices(self.state.carouselDisplays)
	const lowerThirdChoices = displaysByKind(self.state, 'lower-third', '(no lower-third displays found)')
	const quoteCardChoices = displaysByKind(self.state, 'quote-card', '(no quote card displays found)')
	const statusBugChoices = statusBugDisplayChoices(self.state)
	const scoreBugChoices = displaysByKind(self.state, 'score-bug', '(no score bug displays found)')
	const splitsChoices = displaysByKind(self.state, 'splits', '(no splits displays found)')
	const timelineChoices = displaysByKind(self.state, 'timeline', '(no timeline displays found)')
	const comparisonChoices = displaysByKind(self.state, 'comparison', '(no comparison displays found)')
	const clockChoices = displaysByKind(self.state, 'clock', '(no clock displays found)')
	const speakerBadgeChoices = displaysByKind(self.state, 'speaker-badge', '(no speaker badge displays found)')
	const manualTableChoices = displayChoices((self.state.variableDisplays || []).filter((d) => d.kind === 'table' && d.table?.sourceMode === 'manual'), '(no manual tables found)')
	return {
		display_manual_table_row: {
			name: 'Display Library: Update manual table row',
			description: 'Set one cell or show/hide a row in a manual Table. Row and column IDs are shown in the Table designer.',
			options: [
				{ id: 'display', type: 'dropdown', label: 'Manual Table', choices: manualTableChoices, default: manualTableChoices[0].id },
				{ id: 'customDisplay', type: 'textinput', label: 'Override Display ID (optional)', default: '', useVariables: true },
				{ id: 'row', type: 'textinput', label: 'Row ID', default: '', useVariables: true },
				{ id: 'action', type: 'dropdown', label: 'Action', choices: [{ id: 'set', label: 'Set cell' }, { id: 'show', label: 'Show row' }, { id: 'hide', label: 'Hide row' }], default: 'set' },
				{ id: 'field', type: 'textinput', label: 'Column ID', default: '', useVariables: true, isVisible: (options) => options.action === 'set' },
				{ id: 'value', type: 'textinput', label: 'Cell value', default: '', useVariables: true, isVisible: (options) => options.action === 'set' },
			],
			callback: async ({ options }) => run(async () => {
				const displayId = await resolveDisplayId(self, options, 'manual Table')
				const row = (await self.parseVariablesInString(String(options.row || ''))).trim()
				if (!row) throw new Error('Row ID is required')
				const body = { row }
				if (options.action === 'show' || options.action === 'hide') body.enabled = options.action === 'show'
				else {
					body.field = (await self.parseVariablesInString(String(options.field || ''))).trim()
					if (!body.field) throw new Error('Column ID is required')
					body.value = await self.parseVariablesInString(String(options.value || ''))
				}
				return self.api.request(`/api/variable-displays/${encodeURIComponent(displayId)}/table/row`, { method: 'POST', body })
			})(),
		},
		display_bingo_control: {
			name: 'Display Library: Toggle, shuffle or reset bingo card',
			description: 'Toggle/stamp a cell, shuffle card order, or reset stamps on a saved Display Library Bingo card.',
			options: [
				{
					id: 'display',
					type: 'dropdown',
					label: 'Bingo Display',
					choices,
					default: choices[0].id,
				},
				{
					id: 'customDisplay',
					type: 'textinput',
					label: 'Override Display ID (optional)',
					default: '',
					useVariables: true,
				},
				{
					id: 'action',
					type: 'dropdown',
					label: 'Action',
					choices: [
						{ id: 'toggle', label: 'Toggle / Set Cell Stamp' },
						{ id: 'shuffle', label: 'Shuffle Card (Deal Fresh Order)' },
						{ id: 'reset', label: 'Reset Stamps (Clear Board)' },
					],
					default: 'toggle',
				},
				{
					id: 'cell',
					type: 'number',
					label: 'Cell index (0-based, top-left = 0)',
					default: 0,
					min: 0,
					max: 48,
					isVisible: (options) => options.action === 'toggle',
				},
				{
					id: 'stamped',
					type: 'dropdown',
					label: 'Stamp state',
					choices: [
						{ id: 'toggle', label: 'Toggle' },
						{ id: 'true', label: 'Stamp (On)' },
						{ id: 'false', label: 'Unstamp (Off)' },
					],
					default: 'toggle',
					isVisible: (options) => options.action === 'toggle',
				},
				{
					id: 'confirm',
					type: 'checkbox',
					label: 'Confirm shuffling or resetting this Bingo display',
					default: false,
					isVisible: (options) => options.action !== 'toggle',
				},
			],
			callback: async ({ options }) => {
				const action = options.action === 'shuffle' || options.action === 'reset' ? options.action : 'toggle'
				if (action !== 'toggle' && !options.confirm) {
					self.log('warn', 'Display Library Bingo shuffle/reset ignored: confirm checkbox is unchecked')
					return
				}
				return run(async () => {
					const custom = (await self.parseVariablesInString(String(options.customDisplay || ''))).trim()
					const displayId = custom || String(options.display || '').trim()
					if (!displayId) throw new Error('Select a Bingo display or provide a display ID')
					if (action === 'shuffle' || action === 'reset') {
						return self.api.request(`/api/variable-displays/${encodeURIComponent(displayId)}/bingo/${action}`, {
							method: 'POST',
						})
					}
					const cell = Number(options.cell)
					if (!Number.isInteger(cell) || cell < 0) throw new Error('Valid 0-based cell index is required')
					const body = { cell }
					if (options.stamped === 'true') body.stamped = true
					else if (options.stamped === 'false') body.stamped = false
					return self.api.request(`/api/variable-displays/${encodeURIComponent(displayId)}/bingo/toggle`, {
						method: 'POST',
						body,
					})
				})()
			},
		},
		display_checklist_control: {
			name: 'Display Library: Control checklist / objectives',
			description: 'Check next objective, toggle a specific item, or reset a saved Checklist display.',
			options: [
				{
					id: 'display',
					type: 'dropdown',
					label: 'Checklist Display',
					choices: checklistChoices,
					default: checklistChoices[0].id,
				},
				{
					id: 'customDisplay',
					type: 'textinput',
					label: 'Override Display ID (optional)',
					default: '',
					useVariables: true,
				},
				{
					id: 'action',
					type: 'dropdown',
					label: 'Action',
					choices: [
						{ id: 'next', label: 'Check Next Incomplete Item' },
						{ id: 'toggle', label: 'Toggle / Set Item' },
						{ id: 'reset', label: 'Reset All Items' },
					],
					default: 'next',
				},
				{
					id: 'index',
					type: 'number',
					label: 'Item index (0-based, first item = 0)',
					default: 0,
					min: 0,
					max: 59,
					isVisible: (options) => options.action === 'toggle',
				},
				{
					id: 'checked',
					type: 'dropdown',
					label: 'Checked state',
					choices: [
						{ id: 'toggle', label: 'Toggle' },
						{ id: 'true', label: 'Check (Done)' },
						{ id: 'false', label: 'Uncheck' },
					],
					default: 'toggle',
					isVisible: (options) => options.action === 'toggle',
				},
				{
					id: 'confirm',
					type: 'checkbox',
					label: 'Confirm resetting this Checklist display',
					default: false,
					isVisible: (options) => options.action === 'reset',
				},
			],
			callback: async ({ options }) => {
				const action = ['next', 'toggle', 'reset'].includes(options.action) ? options.action : 'next'
				if (action === 'reset' && !options.confirm) {
					self.log('warn', 'Display Library Checklist reset ignored: confirm checkbox is unchecked')
					return
				}
				return run(async () => {
					const custom = (await self.parseVariablesInString(String(options.customDisplay || ''))).trim()
					const displayId = custom || String(options.display || '').trim()
					if (!displayId) throw new Error('Select a Checklist display or provide a display ID')
					if (action === 'next' || action === 'reset') {
						return self.api.request(`/api/variable-displays/${encodeURIComponent(displayId)}/checklist/${action}`, {
							method: 'POST',
						})
					}
					const index = Number(options.index)
					if (!Number.isInteger(index) || index < 0) throw new Error('Valid 0-based item index is required')
					const body = { index }
					if (options.checked === 'true') body.done = true
					else if (options.checked === 'false') body.done = false
					return self.api.request(`/api/variable-displays/${encodeURIComponent(displayId)}/checklist/toggle`, {
						method: 'POST',
						body,
					})
				})()
			},
		},
		display_carousel_control: {
			name: 'Display Library: Control showcase carousel',
			description: 'Advance, go back, jump to a slide, or pause/resume a saved Showcase Carousel display.',
			options: [
				{
					id: 'display',
					type: 'dropdown',
					label: 'Carousel Display',
					choices: carouselChoices,
					default: carouselChoices[0].id,
				},
				{
					id: 'customDisplay',
					type: 'textinput',
					label: 'Override Display ID (optional)',
					default: '',
					useVariables: true,
				},
				{
					id: 'action',
					type: 'dropdown',
					label: 'Action',
					choices: [
						{ id: 'next', label: 'Next Slide' },
						{ id: 'prev', label: 'Previous Slide' },
						{ id: 'goto', label: 'Jump to Slide Index' },
						{ id: 'pause', label: 'Toggle Pause / Resume' },
						{ id: 'pause_on', label: 'Pause Auto-Play' },
						{ id: 'pause_off', label: 'Resume Auto-Play' },
					],
					default: 'next',
				},
				{
					id: 'index',
					type: 'number',
					label: 'Slide index (0-based, first slide = 0)',
					default: 0,
					min: 0,
					max: 29,
					isVisible: (options) => options.action === 'goto',
				},
			],
			callback: async ({ options }) => {
				const action = String(options.action || 'next')
				return run(async () => {
					const custom = (await self.parseVariablesInString(String(options.customDisplay || ''))).trim()
					const displayId = custom || String(options.display || '').trim()
					if (!displayId) throw new Error('Select a Carousel display or provide a display ID')
					if (action === 'next' || action === 'prev') {
						return self.api.request(`/api/variable-displays/${encodeURIComponent(displayId)}/carousel/${action}`, {
							method: 'POST',
						})
					}
					if (action === 'goto') {
						const index = Math.max(0, Math.floor(Number(options.index) || 0))
						return self.api.request(`/api/variable-displays/${encodeURIComponent(displayId)}/carousel/goto`, {
							method: 'POST',
							body: { index },
						})
					}
					const body = action === 'pause_on' ? { paused: true } : action === 'pause_off' ? { paused: false } : {}
					return self.api.request(`/api/variable-displays/${encodeURIComponent(displayId)}/carousel/pause`, {
						method: 'POST',
						body,
					})
				})()
			},
		},
		display_lower_third_control: {
			name: 'Display Library: Control lower-third / chyron',
			description: 'Show, hide, toggle, step cues, or fire a specific/ad-hoc cue on a Display Library Lower-Third.',
			options: [
				{
					id: 'display',
					type: 'dropdown',
					label: 'Lower-Third Display',
					choices: lowerThirdChoices,
					default: lowerThirdChoices[0].id,
				},
				{
					id: 'customDisplay',
					type: 'textinput',
					label: 'Override Display ID (optional)',
					default: '',
					useVariables: true,
				},
				{
					id: 'action',
					type: 'dropdown',
					label: 'Action',
					choices: [
						{ id: 'toggle', label: 'Toggle Show / Hide' },
						{ id: 'show', label: 'Show' },
						{ id: 'hide', label: 'Hide' },
						{ id: 'next', label: 'Next Cue (and Show)' },
						{ id: 'prev', label: 'Previous Cue (and Show)' },
						{ id: 'cue', label: 'Fire Cue Index or Custom Text' },
					],
					default: 'toggle',
				},
				{
					id: 'index',
					type: 'number',
					label: 'Cue index (0-based; ignored if custom Headline is set)',
					default: 0,
					min: 0,
					max: 99,
					isVisible: (options) => options.action === 'cue',
				},
				{
					id: 'headline',
					type: 'textinput',
					label: 'Custom headline override (optional)',
					default: '',
					useVariables: true,
					isVisible: (options) => options.action === 'cue',
				},
				{
					id: 'kicker',
					type: 'textinput',
					label: 'Custom kicker / subtitle override (optional)',
					default: '',
					useVariables: true,
					isVisible: (options) => options.action === 'cue',
				},
				{
					id: 'tag',
					type: 'textinput',
					label: 'Custom tag override (optional)',
					default: '',
					useVariables: true,
					isVisible: (options) => options.action === 'cue',
				},
			],
			callback: async ({ options }) =>
				run(async () => {
					const displayId = await resolveDisplayId(self, options, 'Lower-Third')
					const action = ['show', 'hide', 'toggle', 'next', 'prev', 'cue'].includes(options.action)
						? options.action
						: 'toggle'
					const body = {}
					if (action === 'cue') {
						const headline = (await self.parseVariablesInString(String(options.headline || ''))).trim()
						const kicker = (await self.parseVariablesInString(String(options.kicker || ''))).trim()
						const tag = (await self.parseVariablesInString(String(options.tag || ''))).trim()
						if (headline) {
							body.headline = headline
							if (kicker) body.kicker = kicker
							if (tag) body.tag = tag
						} else {
							body.index = Math.max(0, Math.floor(Number(options.index) || 0))
						}
					}
					return self.api.displayLiveAction(displayId, action, body)
				})(),
		},
		display_quote_card_control: {
			name: 'Display Library: Control featured quote card',
			description: 'Show, hide, toggle, step cues, or push a custom quote onto a Display Library Featured Quote Card.',
			options: [
				{
					id: 'display',
					type: 'dropdown',
					label: 'Quote Card Display',
					choices: quoteCardChoices,
					default: quoteCardChoices[0].id,
				},
				{
					id: 'customDisplay',
					type: 'textinput',
					label: 'Override Display ID (optional)',
					default: '',
					useVariables: true,
				},
				{
					id: 'action',
					type: 'dropdown',
					label: 'Action',
					choices: [
						{ id: 'toggle', label: 'Toggle Show / Hide' },
						{ id: 'show', label: 'Show' },
						{ id: 'hide', label: 'Hide' },
						{ id: 'next', label: 'Next Quote (and Show)' },
						{ id: 'prev', label: 'Previous Quote (and Show)' },
						{ id: 'cue', label: 'Fire Quote Index or Custom Quote' },
					],
					default: 'toggle',
				},
				{
					id: 'index',
					type: 'number',
					label: 'Quote index (0-based; ignored if custom Quote is set)',
					default: 0,
					min: 0,
					max: 99,
					isVisible: (options) => options.action === 'cue',
				},
				{
					id: 'quote',
					type: 'textinput',
					label: 'Custom quote text (optional)',
					default: '',
					useVariables: true,
					isVisible: (options) => options.action === 'cue',
				},
				{
					id: 'author',
					type: 'textinput',
					label: 'Custom author (optional)',
					default: '',
					useVariables: true,
					isVisible: (options) => options.action === 'cue',
				},
				{
					id: 'role',
					type: 'textinput',
					label: 'Custom role / source (optional)',
					default: '',
					useVariables: true,
					isVisible: (options) => options.action === 'cue',
				},
				{
					id: 'category',
					type: 'textinput',
					label: 'Custom category (optional)',
					default: '',
					useVariables: true,
					isVisible: (options) => options.action === 'cue',
				},
			],
			callback: async ({ options }) =>
				run(async () => {
					const displayId = await resolveDisplayId(self, options, 'Quote Card')
					const action = ['show', 'hide', 'toggle', 'next', 'prev', 'cue'].includes(options.action)
						? options.action
						: 'toggle'
					const body = {}
					if (action === 'cue') {
						const quote = (await self.parseVariablesInString(String(options.quote || ''))).trim()
						const author = (await self.parseVariablesInString(String(options.author || ''))).trim()
						const role = (await self.parseVariablesInString(String(options.role || ''))).trim()
						const category = (await self.parseVariablesInString(String(options.category || ''))).trim()
						if (quote) {
							body.quote = quote
							if (author) body.author = author
							if (role) body.role = role
							if (category) body.category = category
						} else {
							body.index = Math.max(0, Math.floor(Number(options.index) || 0))
						}
					}
					return self.api.displayLiveAction(displayId, action, body)
				})(),
		},
		display_status_bug_control: {
			name: 'Display Library: Control broadcast status bug',
			description: 'Show, hide, toggle, cycle states, or jump to a specific state on a Display Library Status Bug.',
			options: [
				{
					id: 'display',
					type: 'dropdown',
					label: 'Status Bug Display',
					choices: statusBugChoices,
					default: statusBugChoices[0].id,
				},
				{
					id: 'customDisplay',
					type: 'textinput',
					label: 'Override Display ID (optional)',
					default: '',
					useVariables: true,
				},
				{
					id: 'action',
					type: 'dropdown',
					label: 'Action',
					choices: [
						{ id: 'toggle', label: 'Toggle Show / Hide' },
						{ id: 'show', label: 'Show' },
						{ id: 'hide', label: 'Hide' },
						{ id: 'next', label: 'Next State' },
						{ id: 'prev', label: 'Previous State' },
						{ id: 'state', label: 'Jump to State Index / ID' },
					],
					default: 'next',
				},
				{
					id: 'index',
					type: 'number',
					label: 'State index (0-based; ignored if State ID is set)',
					default: 0,
					min: 0,
					max: 49,
					isVisible: (options) => options.action === 'state',
				},
				{
					id: 'stateId',
					type: 'textinput',
					label: 'State ID (optional)',
					default: '',
					useVariables: true,
					isVisible: (options) => options.action === 'state',
				},
			],
			callback: async ({ options }) =>
				run(async () => {
					const displayId = await resolveDisplayId(self, options, 'Status Bug')
					const action = ['show', 'hide', 'toggle', 'next', 'prev', 'state'].includes(options.action)
						? options.action
						: 'next'
					const body = {}
					if (action === 'state') {
						const stateId = (await self.parseVariablesInString(String(options.stateId || ''))).trim()
						if (stateId) body.id = stateId
						else body.index = Math.max(0, Math.floor(Number(options.index) || 0))
					}
					return self.api.displayLiveAction(displayId, action, body)
				})(),
		},
		display_score_bug_control: {
			name: 'Display Library: Control score bug / match HUD',
			description: 'Adjust scores or series wins, swap sides, update the round label, or reset a Display Library Score Bug.',
			options: [
				{
					id: 'display',
					type: 'dropdown',
					label: 'Score Bug Display',
					choices: scoreBugChoices,
					default: scoreBugChoices[0].id,
				},
				{
					id: 'customDisplay',
					type: 'textinput',
					label: 'Override Display ID (optional)',
					default: '',
					useVariables: true,
				},
				{
					id: 'action',
					type: 'dropdown',
					label: 'Action',
					choices: [
						{ id: 'score', label: 'Adjust / Set Score' },
						{ id: 'series', label: 'Adjust / Set Series Wins' },
						{ id: 'swap', label: 'Swap Sides' },
						{ id: 'round', label: 'Set Round Label' },
						{ id: 'reset', label: 'Reset Match Scores' },
					],
					default: 'score',
				},
				{
					id: 'side',
					type: 'dropdown',
					label: 'Side',
					choices: [
						{ id: 'a', label: 'Side A (Left / Top)' },
						{ id: 'b', label: 'Side B (Right / Bottom)' },
					],
					default: 'a',
					isVisible: (options) => options.action === 'score' || options.action === 'series',
				},
				{
					id: 'valueMode',
					type: 'dropdown',
					label: 'Change mode',
					choices: [
						{ id: 'delta', label: 'Adjust by delta (+1, -1, etc.)' },
						{ id: 'set', label: 'Set exact value' },
					],
					default: 'delta',
					isVisible: (options) => options.action === 'score' || options.action === 'series',
				},
				{
					id: 'amount',
					type: 'number',
					label: 'Delta / Value',
					default: 1,
					min: -999,
					max: 9999,
					isVisible: (options) => options.action === 'score' || options.action === 'series',
				},
				{
					id: 'roundLabel',
					type: 'textinput',
					label: 'Round label',
					default: '',
					useVariables: true,
					isVisible: (options) => options.action === 'round',
				},
				{
					id: 'confirm',
					type: 'checkbox',
					label: 'Confirm resetting this Score Bug',
					default: false,
					isVisible: (options) => options.action === 'reset',
				},
			],
			callback: async ({ options }) => {
				const action = ['score', 'series', 'swap', 'round', 'reset'].includes(options.action) ? options.action : 'score'
				if (action === 'reset' && !options.confirm) {
					self.log('warn', 'Display Library Score Bug reset ignored: confirm checkbox is unchecked')
					return
				}
				return run(async () => {
					const displayId = await resolveDisplayId(self, options, 'Score Bug')
					const body = {}
					if (action === 'score' || action === 'series') {
						body.side = options.side === 'b' ? 'b' : 'a'
						if (options.valueMode === 'set') body.value = Number(options.amount) || 0
						else body.delta = Number(options.amount ?? 1)
					} else if (action === 'round') {
						body.label = (await self.parseVariablesInString(String(options.roundLabel || ''))).trim()
					}
					return self.api.displayLiveAction(displayId, action, body)
				})()
			},
		},
		display_splits_control: {
			name: 'Display Library: Control splits / segments',
			description: 'Start run, split current segment, skip, undo last split, or reset a Display Library Splits board.',
			options: [
				{
					id: 'display',
					type: 'dropdown',
					label: 'Splits Display',
					choices: splitsChoices,
					default: splitsChoices[0].id,
				},
				{
					id: 'customDisplay',
					type: 'textinput',
					label: 'Override Display ID (optional)',
					default: '',
					useVariables: true,
				},
				{
					id: 'action',
					type: 'dropdown',
					label: 'Action',
					choices: [
						{ id: 'split', label: 'Split Current Segment' },
						{ id: 'start', label: 'Start Run Timer' },
						{ id: 'skip', label: 'Skip Segment' },
						{ id: 'undo', label: 'Undo Last Split' },
						{ id: 'reset', label: 'Reset Splits' },
					],
					default: 'split',
				},
				{
					id: 'confirm',
					type: 'checkbox',
					label: 'Confirm resetting this Splits display',
					default: false,
					isVisible: (options) => options.action === 'reset',
				},
			],
			callback: async ({ options }) => {
				const action = ['start', 'split', 'skip', 'undo', 'reset'].includes(options.action) ? options.action : 'split'
				if (action === 'reset' && !options.confirm) {
					self.log('warn', 'Display Library Splits reset ignored: confirm checkbox is unchecked')
					return
				}
				return run(async () => {
					const displayId = await resolveDisplayId(self, options, 'Splits')
					return self.api.displayLiveAction(displayId, action)
				})()
			},
		},
		display_timeline_control: {
			name: 'Display Library: Control run-of-show timeline',
			description: 'Advance, go back, jump to a segment, mark complete, or reset a Display Library Run-of-Show Timeline.',
			options: [
				{
					id: 'display',
					type: 'dropdown',
					label: 'Timeline Display',
					choices: timelineChoices,
					default: timelineChoices[0].id,
				},
				{
					id: 'customDisplay',
					type: 'textinput',
					label: 'Override Display ID (optional)',
					default: '',
					useVariables: true,
				},
				{
					id: 'action',
					type: 'dropdown',
					label: 'Action',
					choices: [
						{ id: 'next', label: 'Next Segment' },
						{ id: 'prev', label: 'Previous Segment' },
						{ id: 'jump', label: 'Jump to Segment Index' },
						{ id: 'complete', label: 'Mark Current Segment Complete' },
						{ id: 'reset', label: 'Reset Timeline' },
					],
					default: 'next',
				},
				{
					id: 'index',
					type: 'number',
					label: 'Segment index (0-based)',
					default: 0,
					min: 0,
					max: 99,
					isVisible: (options) => options.action === 'jump',
				},
				{
					id: 'confirm',
					type: 'checkbox',
					label: 'Confirm resetting this Timeline display',
					default: false,
					isVisible: (options) => options.action === 'reset',
				},
			],
			callback: async ({ options }) => {
				const action = ['next', 'prev', 'jump', 'complete', 'reset'].includes(options.action) ? options.action : 'next'
				if (action === 'reset' && !options.confirm) {
					self.log('warn', 'Display Library Timeline reset ignored: confirm checkbox is unchecked')
					return
				}
				return run(async () => {
					const displayId = await resolveDisplayId(self, options, 'Timeline')
					const body = action === 'jump' ? { index: Math.max(0, Math.floor(Number(options.index) || 0)) } : {}
					return self.api.displayLiveAction(displayId, action, body)
				})()
			},
		},
		display_comparison_control: {
			name: 'Display Library: Control head-to-head comparison',
			description: 'Assign the left or right entry ID or swap sides on a Display Library Head-to-Head Comparison.',
			options: [
				{
					id: 'display',
					type: 'dropdown',
					label: 'Comparison Display',
					choices: comparisonChoices,
					default: comparisonChoices[0].id,
				},
				{
					id: 'customDisplay',
					type: 'textinput',
					label: 'Override Display ID (optional)',
					default: '',
					useVariables: true,
				},
				{
					id: 'action',
					type: 'dropdown',
					label: 'Action',
					choices: [
						{ id: 'swap', label: 'Swap Left & Right Entries' },
						{ id: 'left', label: 'Set Left Entry ID' },
						{ id: 'right', label: 'Set Right Entry ID' },
					],
					default: 'swap',
				},
				{
					id: 'entry',
					type: 'textinput',
					label: 'Entry ID',
					default: '',
					useVariables: true,
					isVisible: (options) => options.action === 'left' || options.action === 'right',
				},
			],
			callback: async ({ options }) =>
				run(async () => {
					const displayId = await resolveDisplayId(self, options, 'Comparison')
					const action = ['left', 'right', 'swap'].includes(options.action) ? options.action : 'swap'
					const body = {}
					if (action === 'left' || action === 'right') {
						body.entry = (await self.parseVariablesInString(String(options.entry || ''))).trim()
					}
					return self.api.displayLiveAction(displayId, action, body)
				})(),
		},
		display_clock_control: {
			name: 'Display Library: Control clock & date display',
			description:
				'Show/hide, switch digital/analog mode, change timezone, or toggle 12h/24h and seconds on a Display Library Clock.',
			options: [
				{
					id: 'display',
					type: 'dropdown',
					label: 'Clock Display',
					choices: clockChoices,
					default: clockChoices[0].id,
				},
				{
					id: 'customDisplay',
					type: 'textinput',
					label: 'Override Display ID (optional)',
					default: '',
					useVariables: true,
				},
				{
					id: 'action',
					type: 'dropdown',
					label: 'Action',
					choices: [
						{ id: 'toggle', label: 'Toggle Show / Hide' },
						{ id: 'show', label: 'Show' },
						{ id: 'hide', label: 'Hide' },
						{ id: 'mode', label: 'Set Clock Style (Digital / Analog)' },
						{ id: 'tz', label: 'Set Timezone' },
						{ id: 'hour12', label: 'Set / Toggle 12-Hour Format' },
						{ id: 'seconds', label: 'Set / Toggle Seconds' },
					],
					default: 'toggle',
				},
				{
					id: 'mode',
					type: 'dropdown',
					label: 'Clock style',
					choices: [
						{ id: 'digital', label: 'Digital' },
						{ id: 'analog', label: 'Analog' },
						{ id: 'analog-digital', label: 'Analog + Digital' },
					],
					default: 'digital',
					isVisible: (options) => options.action === 'mode',
				},
				{
					id: 'tz',
					type: 'textinput',
					label: 'Timezone (local or IANA, e.g. America/New_York, UTC)',
					default: 'local',
					useVariables: true,
					isVisible: (options) => options.action === 'tz',
				},
				{
					id: 'flagValue',
					type: 'dropdown',
					label: 'Value',
					choices: [
						{ id: 'toggle', label: 'Toggle' },
						{ id: 'true', label: 'On (12h / Show Seconds)' },
						{ id: 'false', label: 'Off (24h / Hide Seconds)' },
					],
					default: 'toggle',
					isVisible: (options) => options.action === 'hour12' || options.action === 'seconds',
				},
			],
			callback: async ({ options }) =>
				run(async () => {
					const displayId = await resolveDisplayId(self, options, 'Clock')
					const action = ['show', 'hide', 'toggle', 'mode', 'tz', 'hour12', 'seconds'].includes(options.action)
						? options.action
						: 'toggle'
					const body = {}
					if (action === 'mode') {
						body.mode = options.mode || 'digital'
					} else if (action === 'tz') {
						body.tz = (await self.parseVariablesInString(String(options.tz || 'local'))).trim() || 'local'
					} else if (action === 'hour12' || action === 'seconds') {
						if (options.flagValue === 'true') body.value = true
						else if (options.flagValue === 'false') body.value = false
					}
					return self.api.displayLiveAction(displayId, action, body)
				})(),
		},
		display_speaker_badge_update: {
			name: 'Display Library: Update speaker badge',
			description: 'Update live profile fields, OBS audio input, or visibility toggles on a Display Library Speaker Badge.',
			options: [
				{
					id: 'display',
					type: 'dropdown',
					label: 'Speaker Badge Display',
					choices: speakerBadgeChoices,
					default: speakerBadgeChoices[0].id,
				},
				{
					id: 'customDisplay',
					type: 'textinput',
					label: 'Override Display ID (optional)',
					default: '',
					useVariables: true,
				},
				{
					id: 'name',
					type: 'textinput',
					label: 'Name (leave blank to keep)',
					default: '',
					useVariables: true,
				},
				{
					id: 'handle',
					type: 'textinput',
					label: 'Handle (leave blank to keep)',
					default: '',
					useVariables: true,
				},
				{
					id: 'pronouns',
					type: 'textinput',
					label: 'Pronouns (leave blank to keep)',
					default: '',
					useVariables: true,
				},
				{
					id: 'location',
					type: 'textinput',
					label: 'Location (leave blank to keep)',
					default: '',
					useVariables: true,
				},
				{
					id: 'statusTag',
					type: 'textinput',
					label: 'Status / Role tag (leave blank to keep)',
					default: '',
					useVariables: true,
				},
				{
					id: 'inputName',
					type: 'textinput',
					label: 'OBS audio input name (leave blank to keep)',
					default: '',
					useVariables: true,
				},
				{
					id: 'showEq',
					type: 'dropdown',
					label: 'EQ meter visibility',
					choices: [
						{ id: 'keep', label: '(Keep current)' },
						{ id: 'true', label: 'Show EQ' },
						{ id: 'false', label: 'Hide EQ' },
					],
					default: 'keep',
				},
			],
			callback: async ({ options }) =>
				run(async () => {
					const displayId = await resolveDisplayId(self, options, 'Speaker Badge')
					const patch = {}
					for (const field of ['name', 'handle', 'pronouns', 'location', 'statusTag', 'inputName']) {
						const val = (await self.parseVariablesInString(String(options[field] || ''))).trim()
						if (val) patch[field] = val
					}
					if (options.showEq === 'true') patch.showEq = true
					else if (options.showEq === 'false') patch.showEq = false
					if (!Object.keys(patch).length) throw new Error('Provide at least one speaker badge field to update')
					return self.api.displaySpeakerUpdate(displayId, patch)
				})(),
		},
	}
}

module.exports.bingoDisplayChoices = bingoDisplayChoices
module.exports.checklistDisplayChoices = checklistDisplayChoices
module.exports.carouselDisplayChoices = carouselDisplayChoices
module.exports.liveVisibleDisplayChoices = liveVisibleDisplayChoices
module.exports.statusBugDisplayChoices = statusBugDisplayChoices
