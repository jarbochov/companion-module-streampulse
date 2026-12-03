function variableOptions(self, types, label) {
	const variables = self.state?.customVariables || self.state?.status?.customVars || []
	const choices = variables
		.filter((variable) => variable?.name && !variable.setId && (!types || types.includes(variable.type)))
		.map((variable) => ({ id: variable.name, label: variable.key || variable.name }))
		.sort((a, b) => a.label.localeCompare(b.label))
	return [
		{
			id: 'selectedVariable',
			type: 'dropdown',
			label,
			choices: [{ id: '', label: '(select a variable or enter a name)' }, ...choices],
			default: '',
		},
		{ id: 'name', type: 'textinput', label: 'Manual API name override (optional)', default: '' },
	]
}

function variableName(options) {
	return String(options.name || options.selectedVariable || '').trim()
}

module.exports = function (self, run) {
	return {
		variable_counter: {
			name: 'Variables: Control number counter (increment, decrement, reset)',
			description:
				'Change a Number variable using its saved bounds and precision; reset uses its explicit reset value. Legacy counters remain supported.',
			options: [
				...variableOptions(self, ['number', 'counter'], 'Number variable'),
				{
					id: 'action',
					type: 'dropdown',
					label: 'Action',
					default: 'increment',
					choices: [
						{ id: 'increment', label: 'Increment' },
						{ id: 'decrement', label: 'Decrement' },
						{ id: 'reset', label: 'Reset' },
					],
				},
				{
					id: 'use_saved_step',
					type: 'checkbox',
					label: 'Use saved Number step',
					default: false,
					isVisible: (options) => options.action !== 'reset',
				},
				{
					id: 'amount',
					type: 'number',
					label: 'Amount',
					default: 1,
					min: 0.000000000001,
					max: 100000,
					isVisible: (options) => !options.use_saved_step && options.action !== 'reset',
				},
			],
			callback: async (e) => {
				try {
					await self.api.variable(
						variableName(e.options),
						e.options.action,
						e.options.use_saved_step || e.options.action === 'reset' ? {} : { amount: e.options.amount },
					)
				} catch (err) {
					self.log('error', err.message)
				}
			},
		},
		variable_set: {
			name: 'Variables: Set a value',
			description:
				'Set a StreamPulse variable value. Existing Numbers retain bounds, precision, reset value and group membership.',
			options: [
				...variableOptions(self, null, 'Variable'),
				{ id: 'value', type: 'textinput', label: 'Value', default: '', useVariables: true },
			],
			callback: async (e) => {
				try {
					await self.api.variable(variableName(e.options), 'set', {
						value: await self.parseVariablesInString(e.options.value),
					})
				} catch (err) {
					self.log('error', err.message)
				}
			},
		},
		variable_roll: {
			name: 'Variables: Roll list / topic',
			description: 'Advance or randomize a StreamPulse list variable (e.g. topic list, challenge wheel)',
			options: variableOptions(self, ['list'], 'List variable'),
			callback: async (e) => run(() => self.api.variableRoll(variableName(e.options)))(),
		},
		variable_toggle: {
			name: 'Variables: Toggle boolean or tag',
			description: 'Toggle a boolean toggle variable (leave Tag blank) or toggle a specific tag on a tags variable.',
			options: [
				...variableOptions(self, ['toggle', 'tags'], 'Toggle or tags variable'),
				{
					id: 'tag',
					type: 'textinput',
					label: 'Tag value (blank = toggle boolean)',
					default: '',
					useVariables: true,
				},
			],
			callback: async (e) =>
				run(async () => {
					const name = variableName(e.options)
					if (!name) throw new Error('Variable API name is required')
					const tag = (await self.parseVariablesInString(String(e.options.tag || ''))).trim()
					return self.api.variable(name, 'toggle', tag ? { value: tag } : {})
				})(),
		},
		variable_select_step: {
			name: 'Variables: Cycle select variable (next / prev)',
			description: 'Advance a StreamPulse select variable to the next or previous configured option.',
			options: [
				...variableOptions(self, ['select'], 'Select variable'),
				{
					id: 'direction',
					type: 'dropdown',
					label: 'Direction',
					default: 'next',
					choices: [
						{ id: 'next', label: 'Next option' },
						{ id: 'prev', label: 'Previous option' },
					],
				},
			],
			callback: async (e) =>
				run(async () => {
					const name = variableName(e.options)
					if (!name) throw new Error('Select variable API name is required')
					const dir = e.options.direction === 'prev' ? 'prev' : 'next'
					return self.api.variable(name, dir, {})
				})(),
		},
		variable_tags_clear: {
			name: 'Variables: Clear all tags',
			description: 'Remove all active tags from a StreamPulse tags variable.',
			options: variableOptions(self, ['tags'], 'Tags variable'),
			callback: async (e) =>
				run(async () => {
					const name = variableName(e.options)
					if (!name) throw new Error('Tags variable API name is required')
					return self.api.variable(name, 'clear', {})
				})(),
		},
	}
}
