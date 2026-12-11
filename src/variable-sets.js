const setChoices = (self) => {
	const list = (self.state.variableSets || []).map((set) => ({ id: set.id, label: set.name || set.id }))
	return list.length ? list : [{ id: '', label: '(no Variable Sets found)' }]
}

const setOption = (self) => ({
	id: 'set',
	type: 'dropdown',
	label: 'Variable Set',
	choices: setChoices(self),
	default: setChoices(self)[0].id,
})

const trackerChoices = (sets, withTarget = false) => {
	const choices = []
	for (const set of sets || []) {
		for (const field of set.fields || []) {
			const fieldId = field.id || field.key
			if (field.type !== 'checklist' || !fieldId) continue
			const label = `${set.name || set.id} / ${field.label || field.name || fieldId}`
			if (!withTarget) {
				choices.push({ id: JSON.stringify([set.id, fieldId]), label })
				continue
			}
			const targetSet = sets.find((candidate) => candidate.id === field.targetSet)
			for (const target of targetSet?.roster || []) {
				choices.push({
					id: JSON.stringify([set.id, fieldId, target.id]),
					label: `${label} / ${target.label || target.id}`,
				})
			}
		}
	}
	return choices.length ? choices : [{ id: '', label: withTarget ? '(no tracker items found)' : '(no trackers found)' }]
}

const entryFieldChoices = (sets, numericOnly = false) => {
	const choices = []
	for (const set of sets || []) {
		const name = set.name || set.id
		if (!numericOnly) {
			for (const property of ['label', 'enabled', 'inGroup']) {
				choices.push({ id: JSON.stringify([set.id, 'property', property]), label: `${name} / ${property}` })
			}
		}
		for (const field of set.fields || []) {
			const fieldId = field.id || field.key
			if (!fieldId || field.type === 'checklist' || (numericOnly && !['number', 'counter'].includes(field.type)))
				continue
			choices.push({
				id: JSON.stringify([set.id, 'field', fieldId]),
				label: `${name} / ${field.label || field.name || fieldId}`,
			})
		}
	}
	return choices.length ? choices : [{ id: '', label: '(no matching fields found)' }]
}

const escapeExpr = (value) =>
	String(value || '')
		.replace(/\\/g, '\\\\')
		.replace(/'/g, "\\'")

const setEntryPickerOptions = (
	self,
	{
		idPrefix = 'entry',
		setOptionId = 'set',
		label = 'Entry',
		manualId = 'entry',
		manualLabel = 'Manual / variable entry override (optional)',
	} = {},
) => {
	const sets = self.state.variableSets || []
	const opts = []
	for (const set of sets) {
		const roster = Array.isArray(set.roster) ? set.roster : []
		const choices = [
			{ id: '', label: '(Use manual / variable override)' },
			...roster.map((e) => ({
				id: e.id,
				label: e.label && e.label !== e.id ? `${e.label} (${e.id})` : e.id,
			})),
		]
		opts.push({
			id: `${idPrefix}_${set.id}`,
			type: 'dropdown',
			label,
			choices,
			default: roster[0]?.id ?? '',
			isVisibleExpression: `$(options:${setOptionId}) == '${escapeExpr(set.id)}'`,
		})
	}
	opts.push({
		id: manualId,
		type: 'textinput',
		label: manualLabel,
		default: '',
		useVariables: true,
	})
	return opts
}

const resolveSetEntrySelection = (options, { idPrefix = 'entry', setOptionId = 'set', manualId = 'entry' } = {}) => {
	const manual = String(options?.[manualId] ?? '').trim()
	if (manual) return manual
	const setId = String(options?.[setOptionId] ?? '').trim()
	if (setId) {
		const key = `${idPrefix}_${setId}`
		if (Object.prototype.hasOwnProperty.call(options || {}, key)) {
			return String(options[key] ?? '').trim()
		}
	}
	return ''
}

const setSlotPickerOptions = (
	self,
	{
		idPrefix = 'slot',
		setOptionId = 'set',
		label = 'Slot',
		manualId = 'slot',
		manualLabel = 'Manual / variable slot override (optional)',
		includeAll = false,
		defaultSlotIndex = 0,
	} = {},
) => {
	const sets = self.state.variableSets || []
	const opts = []
	for (const set of sets) {
		const count = Math.max(0, Number(set.slotsCount) || (Array.isArray(set.slots) ? set.slots.length : 0))
		const names = Array.isArray(set.slotNames) ? set.slotNames : []
		const slotChoices = []
		for (let i = 0; i < count; i++) {
			const num = String(i + 1)
			const customName = String(names[i] || '').trim()
			slotChoices.push({
				id: num,
				label: customName ? `${num}: ${customName}` : `Slot ${num}`,
			})
		}
		if (includeAll) slotChoices.push({ id: 'all', label: 'All slots' })
		const choices = [{ id: '', label: '(Use manual / variable override)' }, ...slotChoices]
		const def = slotChoices[defaultSlotIndex]?.id ?? slotChoices[0]?.id ?? ''
		opts.push({
			id: `${idPrefix}_${set.id}`,
			type: 'dropdown',
			label,
			choices,
			default: def,
			isVisibleExpression: `$(options:${setOptionId}) == '${escapeExpr(set.id)}'`,
		})
	}
	opts.push({
		id: manualId,
		type: 'textinput',
		label: manualLabel,
		default: '',
		useVariables: true,
	})
	return opts
}

const resolveSetSlotSelection = (options, { idPrefix = 'slot', setOptionId = 'set', manualId = 'slot' } = {}) => {
	const manual = String(options?.[manualId] ?? '').trim()
	if (manual) return manual
	const setId = String(options?.[setOptionId] ?? '').trim()
	if (setId) {
		const key = `${idPrefix}_${setId}`
		if (Object.prototype.hasOwnProperty.call(options || {}, key)) {
			return String(options[key] ?? '').trim()
		}
	}
	return ''
}

const setPrefix = (id) =>
	`set_${String(id)
		.toLowerCase()
		.replace(/[^a-z0-9_]/g, '_')}`

const setShape = (sets) => JSON.stringify((sets || []).map((set) => [set.id, set.name, set.slotsCount]))
const entryLabel = (set, id) => (id && (set.roster || []).find((entry) => entry.id === id)?.label) || ''

module.exports = {
	setChoices,
	setOption,
	setEntryPickerOptions,
	resolveSetEntrySelection,
	setSlotPickerOptions,
	resolveSetSlotSelection,
	setPrefix,
	setShape,
	entryLabel,
	trackerChoices,
	entryFieldChoices,
}
