import React, { useEffect } from 'react';
import { usePage } from '@inertiajs/react';
import FormSection from '../../components/FormSection';
import Label from '../../components/inputs/Label';
import TextInput from '../../components/inputs/TextInput';
import Error from '../../components/inputs/Error';
import RadioGroup from '../../components/inputs/RadioGroup';
import Help from '../../components/inputs/Help';
import LocationInput from '../../components/inputs/LocationInput';
import DateCalendarInput from '../../components/inputs/DateCalendarInput';
import TimeInput from '../../components/inputs/Time';
import DetailToggle from '../../components/inputs/DetailToggle';
import CheckboxWithLabel from '../../components/inputs/CheckboxWithLabel';
import RichTextInput from '../../components/inputs/RichTextInput';
import TextareaInput from '../../components/inputs/TextareaInput';
import { DateTime } from 'luxon';
import EventTypeBadge from '../../components/EventTypeBadge';
import { setTime } from '../../utils/eventDateTime';

const EventFormDetails = ({ data, setData, errors, event, types }) => {
	const { timezone_label: timezoneLabel } = usePage().props.tenant;
	const rawDateFormat = 'yyyy-MM-dd HH:mm:ss';

	function setLocation(value) {
		setData({
			...data,
			location_place_id: value.place_id,
			location_name: value.name,
			location_icon: value.icon,
			location_address: value.address,
		});
	}

	useEffect(() => {
		setData({
			...data,
			end_date: constrainEndDate(data.end_date),
			call_time: constrainCallTime(data.call_time),
			repeat_until: constrainRepeatUntil(data.repeat_until),
		});
	}, [data.start_date]);

	function setStartDate(value) {
		setData({
			...data,
			start_date: setDay(DateTime.fromJSDate(value), data.start_date),
			call_time: setDay(DateTime.fromJSDate(value), data.start_date),
		});
	}

	function setStartTime(value) {
		setData('start_date', setTime(DateTime.fromISO(value), data.start_date));
	}

	function setEndDate(value) {
		setData('end_date', constrainEndDate(setDay(DateTime.fromJSDate(value), data.end_date)));
	}

	function setEndTime(value) {
		setData('end_date', constrainEndDate(setTime(DateTime.fromISO(value), data.end_date)));
	}

	function setCallTime(value) {
		setData('call_time', constrainCallTime(setTime(DateTime.fromISO(value), data.call_time)));
	}

	function setRepeatUntil(value) {
		setData('repeat_until', constrainRepeatUntil(DateTime.fromJSDate(value)));
	}

	function constrainEndDate(newEndDate) {
		const minEndDateAfterStartDate = { minutes: 15 };
		if (data.start_date.plus(minEndDateAfterStartDate) > newEndDate) {
			return data.start_date.plus(minEndDateAfterStartDate);
		}
		return newEndDate;
	}

	function constrainCallTime(newCallTime) {
		const minCallTimeBeforeStartTime = { minutes: 0 };
		if (data.start_date.minus(minCallTimeBeforeStartTime) < newCallTime) {
			return data.start_date.minus(minCallTimeBeforeStartTime);
		}
		return newCallTime;
	}

	function constrainRepeatUntil(newRepeatUntilDate) {
		if (data.start_date > newRepeatUntilDate) {
			return data.start_date;
		}
		return newRepeatUntilDate;
	}

	function setDay(source, target) {
		return target.set({
			year: source.year,
			month: source.month,
			day: source.day,

			hour: target.hour,
			minute: target.minute,
		});
	}

	function strToTitleCase(str) {
		return str.replace(/\w\S*/g, function(txt) {
			return txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase();
		});
	}

	return (
		<>
			<FormSection title="Event Details">
				<div className="sm:col-span-6">
					<Label label="Title" forInput="title" />
					<TextInput
						name="title"
						value={data.title}
						updateFn={value => setData('title', value)}
						hasErrors={!!errors.title}
					/>
					{errors.title && <Error>{errors.title}</Error>}
				</div>

				<div className="sm:col-span-6">
					<RadioGroup
						label={<Label label="Event Type" />}
						options={types.map(type => ({ id: type.id, name: type.title }))}
						selected={data.type_id}
						setSelected={value => setData('type_id', value)}
						renderOption={type => <EventTypeBadge eventTypeName={type.name} />}
					/>
					{errors.type_id && <Error>{errors.type_id}</Error>}
				</div>

				<div className="sm:col-span-6">
					<Label label="Location" forInput="location" />
					<LocationInput
						name="location"
						value={{
							label: data.location_place_id
								? `${data.location_name} (${data.location_address})`
								: data.location_address,
							value: { place_id: data.location_place_id },
						}}
						updateFn={setLocation}
						hasErrors={!!errors.location}
					/>
					{errors.location_place_id && <Error>{errors.location_place_id}</Error>}
					{errors.location_name && <Error>{errors.location_name}</Error>}
					{errors.location_icon && <Error>{errors.location_icon}</Error>}
					{errors.location_address && <Error>{errors.location_address}</Error>}
				</div>

				<div className="sm:col-span-6">
					<Label label="Description" forInput="description" />
					<RichTextInput
						value={data.description}
						updateFn={value => setData(current => ({ ...current, description: value }))}
					/>
					{errors.description && <Error>{errors.description}</Error>}
				</div>

				<div className="relative z-20 sm:col-span-4">
					<Label label="Start Date" forInput="start_date" />
					<DateCalendarInput
						name="start_date"
						value={data.start_date.toISO()}
						startMonth={new Date(new Date().getFullYear(), 0)}
						endMonth={new Date(new Date().getFullYear() + 5, 11)}
						updateFn={setStartDate}
						hasErrors={!!errors.start_date}
					/>
					{errors.start_date && <Error>{errors.start_date}</Error>}
					<Help>{data.start_date.toFormat(rawDateFormat)}</Help>
				</div>

				<div className="sm:col-span-1">
					<Label label="Start / On Stage Time" forInput="start_time" />
					<TimeInput
						name="start_time"
						value={data.start_date.toLocaleString(DateTime.TIME_24_SIMPLE)}
						updateFn={setStartTime}
					/>
				</div>

				<div className="sm:col-span-1">
					<Label label="Arrival Time" forInput="call_time" />
					<TimeInput
						name="call_time"
						value={data.call_time.toLocaleString(DateTime.TIME_24_SIMPLE)}
						updateFn={setCallTime}
					/>
					<Help>
						<strike>15 min before</strike> - Update: No longer required.
					</Help>
				</div>

				<div className="relative z-10 sm:col-span-4">
					<Label label="End Date" forInput="end_date" />
					<DateCalendarInput
						name="end_date"
						value={data.end_date.toISO()}
						startMonth={new Date(new Date().getFullYear(), 0)}
						endMonth={new Date(new Date().getFullYear() + 5, 11)}
						updateFn={setEndDate}
						hasErrors={!!errors.end_date}
					/>
					{errors.end_date && <Error>{errors.end_date}</Error>}
					<Help>Timezone: {timezoneLabel}</Help>
				</div>

				<div className="sm:col-span-2">
					<Label label="End Time" forInput="end_time" />
					<TimeInput
						name="end_time"
						value={data.end_date.toLocaleString(DateTime.TIME_24_SIMPLE)}
						updateFn={setEndTime}
					/>
					<Help>At least 15 min after</Help>
				</div>

				<div className="sm:col-span-6">
					<DetailToggle
						label="Repeating Event?"
						value={data.is_repeating}
						updateFn={value => setData('is_repeating', value)}
					/>
				</div>
			</FormSection>

			{data.is_repeating && (
				<FormSection title="Repeating Event Details">
					<div className="sm:col-span-6">
						<RadioGroup
							label={<Label label="Repeat Every" />}
							options={['day', 'week', 'month', 'year'].map(unit => ({
								id: unit,
								name: strToTitleCase(unit),
							}))}
							selected={data.repeat_frequency_unit}
							setSelected={value => setData('repeat_frequency_unit', value)}
						/>
						{errors.repeat_frequency_unit && <Error>{errors.repeat_frequency_unit}</Error>}
					</div>

					<div className="sm:col-span-6">
						<Label label="Repeat Until" forInput="repeat_until" />
						<DateCalendarInput
							name="repeat_until"
							value={data.repeat_until.toISO()}
							startMonth={new Date(new Date().getFullYear(), 0)}
							endMonth={new Date(new Date().getFullYear() + 5, 11)}
							updateFn={setRepeatUntil}
							hasErrors={!!errors.repeat_until}
						/>
						{errors.repeat_until && <Error>{errors.repeat_until}</Error>}
					</div>
				</FormSection>
			)}

			<FormSection title="Notifications">
				<CheckboxWithLabel
					label={
						event
							? 'Send "Event Updated" notification to singers?'
							: 'Send "Event Created" notification to singers?'
					}
					id="send_notification"
					name="send_notification"
					value={true}
					checked={data.send_notification}
					onChange={e => setData('send_notification', e.target.checked)}
					className="mr-8 mb-4"
				/>
				{event && data.send_notification && (
					<div className="sm:col-span-6">
						<Label label="Message (optional)" forInput="notification_message" />
						<TextareaInput
							name="notification_message"
							value={data.notification_message}
							updateFn={value => setData('notification_message', value)}
						/>
					</div>
				)}
			</FormSection>
		</>
	);
};

export default EventFormDetails;
