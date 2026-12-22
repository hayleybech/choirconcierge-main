import React from 'react';
import { DateTime } from 'luxon';
import Button from '../../components/inputs/ButtonV2';
import CheckboxWithLabel from '../../components/inputs/CheckboxWithLabel';
import DateCalendarInput from '../../components/inputs/DateCalendarInput';
import FormSection from '../../components/FormSection';
import Help from '../../components/inputs/Help';
import Icon from '../../components/Icon';
import Label from '../../components/inputs/Label';
import RichTextInput from '../../components/inputs/RichTextInput';
import TextInput from '../../components/inputs/TextInput';
import TimeInput from '../../components/inputs/Time';

const PollFormDetails = ({ data, setData, errors, poll }) => {
	const updateOption = (index, value) => {
		const options = [...data.options];
		options[index] = value;
		setData('options', options);
	};

	const addOption = () => {
		setData('options', [...data.options, '']);

		if (poll) {
			setData('option_ids', [...data.option_ids, null]);
		}
	};

	const removeOption = index => {
		setData(
			'options',
			data.options.filter((_, optionIndex) => optionIndex !== index)
		);

		if (poll) {
			setData(
				'option_ids',
				data.option_ids.filter((_, optionIndex) => optionIndex !== index)
			);
		}
	};

	function setCloseAtDate(value) {
		const date = DateTime.fromJSDate(value);
		const target = data.close_at ?? DateTime.now().set({ hour: 23, minute: 59, second: 59 });

		setData(
			'close_at',
			target.set({
				year: date.year,
				month: date.month,
				day: date.day,
			})
		);
	}

	function setCloseAtTime(value) {
		const time = DateTime.fromISO(value);
		const target = data.close_at ?? DateTime.now();

		setData(
			'close_at',
			target.set({
				hour: time.hour,
				minute: time.minute,
				second: 0,
			})
		);
	}

	return (
		<>
			<FormSection title="Poll Details">
				<div className="sm:col-span-6">
					<Label forInput="title">Title</Label>
					<TextInput
						name="title"
						value={data.title}
						updateFn={value => setData('title', value)}
						hasErrors={!!errors.title}
					/>
					{errors.title && <p className="text-sm text-red-600 mt-1">{errors.title}</p>}
				</div>

				<div className="sm:col-span-6">
					<Label forInput="description">Description</Label>
					<RichTextInput
						value={data.description}
						updateFn={value => setData('description', value)}
						hasErrors={!!errors.description}
						max={1000}
					/>
					{errors.description && <p className="text-sm text-red-600 mt-1">{errors.description}</p>}
				</div>

				<div className="relative z-20 sm:col-span-4">
					<Label forInput="close_at">Deadline (optional)</Label>
					<DateCalendarInput
						name="close_at"
						value={data.close_at}
						startMonth={new Date(new Date().getFullYear(), 0)}
						endMonth={new Date(new Date().getFullYear() + 1, 11)}
						updateFn={setCloseAtDate}
						hasErrors={!!errors.close_at}
					/>
					{errors.close_at && <p className="mt-1 text-sm text-red-600">{errors.close_at}</p>}
					{data.close_at && <Help>Will close at {data.close_at.toLocaleString(DateTime.DATETIME_MED)}</Help>}
				</div>

				<div className="sm:col-span-2">
					<Label forInput="close_at_time">Time</Label>
					<TimeInput
						name="close_at_time"
						value={data.close_at?.toLocaleString(DateTime.TIME_24_SIMPLE) ?? null}
						updateFn={setCloseAtTime}
						disabled={!data.close_at}
					/>
				</div>

				<div className="sm:col-span-6">
					<CheckboxWithLabel
						label="Allow multiple selections"
						id="can_vote_multiple"
						name="can_vote_multiple"
						checked={!!data.can_vote_multiple}
						onChange={event => setData('can_vote_multiple', event.target.checked)}
					/>
				</div>

				<div className="sm:col-span-6">
					<CheckboxWithLabel
						label="Anonymous voting"
						id="is_anonymous"
						name="is_anonymous"
						checked={poll ? !!poll.is_anonymous : !!data.is_anonymous}
						disabled={!!poll}
						onChange={poll ? undefined : event => setData('is_anonymous', event.target.checked)}
					/>
					<Help>This setting cannot be changed after creation.</Help>
				</div>
			</FormSection>

			<FormSection title="Options">
				<div className="sm:col-span-6">
					<div className="space-y-3">
						{data.options.map((option, index) => (
							<div key={index} className="flex items-center gap-2">
								<TextInput
									name={`option-${index}`}
									value={option}
									updateFn={value => updateOption(index, value)}
									wrapperClasses="flex-1"
									placeholder={`Option ${index + 1}`}
									hasErrors={!!errors[`options.${index}`]}
								/>
								<Button
									type="button"
									intent="danger"
									weight="outline"
									size="md"
									onClick={() => removeOption(index)}
									disabled={data.options.length <= 1}
								>
									<Icon icon="trash" mr />
									Remove
								</Button>
							</div>
						))}
						<Button type="button" intent="secondary" weight="solid" size="md" onClick={addOption}>
							<Icon icon="plus" mr />
							Add Option
						</Button>
					</div>
					{errors.options && <p className="mt-1 text-sm text-red-600">{errors.options}</p>}
				</div>
			</FormSection>
		</>
	);
};

export default PollFormDetails;
