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

function migratePageTwoStepOption(entry) {
	const raw = String(entry?.options?.page || '')
	const sep = raw.indexOf('::')
	if (sep < 1) return false
	const overlay = raw.slice(0, sep)
	const page = raw.slice(sep + 2)
	entry.options.overlay = overlay
	entry.options[`page_${overlay}`] = page
	delete entry.options.page
	return true
}

function migrateSlotCropOption(entry) {
	if (entry?.options?.mode !== 'slot' || !entry?.options?.slotInput) return false
	try {
		const parsed = JSON.parse(entry.options.slotInput)
		if (!Array.isArray(parsed) || !parsed[0] || !parsed[1]) return false
		entry.options.cropSlot = parsed[0]
		entry.options[`crop_source_${parsed[0]}`] = parsed[1]
		delete entry.options.slotInput
		return true
	} catch {
		return false
	}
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
	function migrateTwoStepPageAndCropPickers(_context, props) {
		const updatedActions = []
		const updatedFeedbacks = []
		for (const action of props?.actions || []) {
			if (
				(action?.actionId === 'page_goto' || action?.actionId === 'page_set_enabled') &&
				migratePageTwoStepOption(action)
			) {
				updatedActions.push(action)
			} else if (action?.actionId === 'obs_layout_crop_reset' && migrateSlotCropOption(action)) {
				updatedActions.push(action)
			}
		}
		for (const feedback of props?.feedbacks || []) {
			if (
				(feedback?.feedbackId === 'page_enabled' || feedback?.feedbackId === 'page_current') &&
				migratePageTwoStepOption(feedback)
			) {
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
