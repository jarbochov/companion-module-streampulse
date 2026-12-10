function migrateSlotSelectionOption(entry) {
	const raw = String(entry?.options?.selection || '')
	const sep = raw.indexOf('::')
	if (sep < 1) return false
	const slotId = raw.slice(0, sep)
	const sourceName = raw.slice(sep + 2)
	entry.options.slot = slotId
	entry.options[`source_${slotId}`] = sourceName
	delete entry.options.selection
	return true
}

module.exports = [
	/*
	 * Place your upgrade scripts here
	 * Remember that once it has been added it cannot be removed!
	 */
	function migrateSourceSlotTwoStepPicker(_context, props) {
		const updatedActions = []
		const updatedFeedbacks = []
		for (const action of props?.actions || []) {
			if (action?.actionId === 'obs_layout_source_slot' && migrateSlotSelectionOption(action)) {
				updatedActions.push(action)
			}
		}
		for (const feedback of props?.feedbacks || []) {
			if (feedback?.feedbackId === 'obs_source_slot_active' && migrateSlotSelectionOption(feedback)) {
				updatedFeedbacks.push(feedback)
			}
		}
		return {
			updatedConfig: null,
			updatedActions,
			updatedFeedbacks,
		}
	},
]
