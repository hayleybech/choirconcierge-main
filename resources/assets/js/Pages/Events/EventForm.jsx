import React, { useState } from 'react';
import { useForm } from '@inertiajs/react';
import { DateTime } from 'luxon';
import FormFooter from '../../components/FormFooter';
import Form from '../../components/Form';
import FormWrapper from '../../components/FormWrapper';
import FormTabs, { FormTabPanel } from '../../components/FormTabs';
import Button from '../../components/inputs/ButtonV2';
import ButtonLink from '../../components/inputs/ButtonLinkV2';
import { dateTimeFromISO } from '../../utils/eventDateTime';
import useRoute from '../../hooks/useRoute';
import EventFormDetails from './EventFormDetails';
import EventFormTargeting from './EventFormTargeting';

const EventForm = ({ event, types, mode, ensembles = [], roles = [], voiceParts = [] }) => {
	const { route } = useRoute();
	const [activeTab, setActiveTab] = useState('details');
	const tabs = [
		{ id: 'details', label: 'Details' },
		{ id: 'targeting', label: 'Member Targeting' },
	];
	const { data, setData, post, put, processing, errors, transform } = useForm({
		title: event?.title ?? '',
		type_id: event?.type.id ?? null,
		location_name: event?.location_name ?? '',
		location_place_id: event?.location_place_id ?? '',
		location_icon: event?.location_icon ?? '',
		location_address: event?.location_address ?? '',
		description: event?.description ?? '',
		ensembles: event?.ensembles?.map(ensemble => ensemble.id) ?? [],
		member_singer_ids: event?.member_singer_ids ?? event?.member_users?.map(singer => singer.id) ?? [],
		member_role_ids: event?.member_role_ids ?? event?.member_roles?.map(role => role.id) ?? [],
		member_voice_part_ids:
			event?.member_voice_part_ids ?? event?.member_voice_parts?.map(voicePart => voicePart.id) ?? [],
		...(event ? { send_notification: false, notification_message: '' } : { send_notification: true }),
		is_repeating: event?.is_repeating ?? false,
		repeat_frequency_unit: event?.repeat_frequency_unit ?? null,

		start_date: dateTimeFromISO(event?.start_date),
		end_date: dateTimeFromISO(event?.end_date),
		call_time: event?.call_time ? DateTime.fromISO(event.call_time) : DateTime.now(),
		repeat_until: event?.repeat_until ? DateTime.fromISO(event.repeat_until) : DateTime.now(),
	});

	const rawDateFormat = 'yyyy-MM-dd HH:mm:ss';

	function submit(e) {
		e.preventDefault();
		const options = {
			onError: validationErrors =>
				setActiveTab(
					Object.keys(validationErrors).some(
						field => field.startsWith('ensembles') || field.startsWith('member_')
					)
						? 'targeting'
						: 'details'
				),
		};

		event
			? event.is_repeating
				? put(route('events.recurring.update', { event, mode }), options)
				: put(route('events.update', { event }), options)
			: post(route('events.store'), options);
	}

	transform(data => ({
		...data,
		start_date: data.start_date.toFormat(rawDateFormat),
		end_date: data.end_date.toFormat(rawDateFormat),
		call_time: data.call_time.toFormat(rawDateFormat),
		repeat_until: data.repeat_until.toFormat(rawDateFormat),
	}));

	return (
		<FormWrapper>
			<Form onSubmit={submit}>
				<FormTabs
					tabs={tabs}
					activeTab={activeTab}
					setActiveTab={setActiveTab}
					idPrefix="event-form"
					ariaLabel="Event form tabs"
				>
					<FormTabPanel tab="details" active={activeTab === 'details'} idPrefix="event-form">
						<EventFormDetails data={data} setData={setData} errors={errors} event={event} types={types} />
					</FormTabPanel>
					<FormTabPanel tab="targeting" active={activeTab === 'targeting'} idPrefix="event-form">
						<EventFormTargeting
							data={data}
							setData={setData}
							errors={errors}
							event={event}
							ensembles={ensembles}
							roles={roles}
							voiceParts={voiceParts}
						/>
					</FormTabPanel>
				</FormTabs>
				<FormFooter>
					<ButtonLink href={event ? route('events.show', { event }) : route('events.index')}>
						Cancel
					</ButtonLink>
					<Button intent="primary" weight="solid" type="submit" className="ml-3" disabled={processing}>
						Save
					</Button>
				</FormFooter>
			</Form>
		</FormWrapper>
	);
};

export default EventForm;
