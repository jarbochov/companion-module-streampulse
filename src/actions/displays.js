function displayChoices(displays, emptyLabel) {
	const list = Array.isArray(displays) ? displays : []
	return list.length
		? list.map((d) => ({ id: d.id, label: d.name || d.id }))
		: [{ id: '', label: emptyLabel }]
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

module.exports = function (self, run) {
	const choices = bingoDisplayChoices(self.state.bingoDisplays)
	const checklistChoices = checklistDisplayChoices(self.state.checklistDisplays)
	const carouselChoices = carouselDisplayChoices(self.state.carouselDisplays)
	return {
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
					if (options.checked === 'true') body.checked = true
					else if (options.checked === 'false') body.checked = false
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
	}
}

module.exports.bingoDisplayChoices = bingoDisplayChoices
module.exports.checklistDisplayChoices = checklistDisplayChoices
module.exports.carouselDisplayChoices = carouselDisplayChoices
