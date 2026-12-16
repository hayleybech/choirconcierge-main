import React, {useEffect, useState} from 'react';
import {useForm, usePage} from "@inertiajs/react";
import FormSection from "../../components/FormSection";
import Label from "../../components/inputs/Label";
import TextInput from "../../components/inputs/TextInput";
import Error from "../../components/inputs/Error";
import CheckboxGroup from "../../components/inputs/CheckboxGroup";
import RadioGroup from "../../components/inputs/RadioGroup";
import Help from "../../components/inputs/Help";
import ButtonLink from "../../components/inputs/ButtonLinkV2";
import Button from "../../components/inputs/ButtonV2";
import LocationInput from "../../components/inputs/LocationInput";
import DateCalendarInput from "../../components/inputs/DateCalendarInput";
import TimeInput from "../../components/inputs/Time";
import DetailToggle from "../../components/inputs/DetailToggle";
import {DateTime} from "luxon";
import FormFooter from "../../components/FormFooter";
import Form from "../../components/Form";
import CheckboxWithLabel from "../../components/inputs/CheckboxWithLabel";
import RichTextInput from "../../components/inputs/RichTextInput";
import TextareaInput from "../../components/inputs/TextareaInput";
import FormWrapper from "../../components/FormWrapper";
import useRoute from "../../hooks/useRoute";
import { dateTimeFromISO, setTime } from "../../utils/eventDateTime";
import Badge from '../../components/Badge';
import EventTypeBadge from '../../components/EventTypeBadge';
import TargetingPreview from '../../components/TargetingPreview';
import VoicePartTag from '../../components/VoicePartTag';
import SingerSelect from '../../components/inputs/SingerSelect';
 
const EventForm = ({ event, types, mode, ensembles = [], roles = [], voiceParts = [] }) => {
    const { route } = useRoute();
    const [activeTab, setActiveTab] = useState('details');
    const tabs = [
        ['details', 'Details'],
        ['targeting', 'Member Targeting'],
    ];
    const { timezone_label } = usePage().props.tenant;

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
        member_voice_part_ids: event?.member_voice_part_ids ?? event?.member_voice_parts?.map(voicePart => voicePart.id) ?? [],
        ...(event ? { send_notification: false, notification_message: '' } : { send_notification: true }),
        is_repeating: event?.is_repeating ?? false,
        repeat_frequency_unit: event?.repeat_frequency_unit ?? null,

        start_date: dateTimeFromISO(event?.start_date),
        end_date: dateTimeFromISO(event?.end_date),
        call_time: event?.call_time ? DateTime.fromISO(event.call_time) : DateTime.now(),
        repeat_until: event?.repeat_until ? DateTime.fromISO(event.repeat_until) : DateTime.now(),
    });
    const previewUrl = route('member-targeting.preview');

    const rawDateFormat = 'yyyy-MM-dd HH:mm:ss';

    function submit(e) {
        e.preventDefault();
        const options = {
            onError: validationErrors => setActiveTab(
                Object.keys(validationErrors).some(field => field.startsWith('ensembles') || field.startsWith('member_'))
                    ? 'targeting'
                    : 'details'
            ),
        };

        event
            ? (event.is_repeating
                ? put(route('events.recurring.update', {event, mode}), options)
                : put(route('events.update', {event}), options)
            )
            : post(route('events.store'), options);
    }

    transform((data) => ({
        ...data,
        start_date: data.start_date.toFormat(rawDateFormat),
        end_date: data.end_date.toFormat(rawDateFormat),
        call_time: data.call_time.toFormat(rawDateFormat),
        repeat_until: data.repeat_until.toFormat(rawDateFormat),
    }));

    function setLocation(value) {
        setData({
            ...data,
            location_place_id: value.place_id,
            location_name: value.name,
            location_icon: value.icon,
            location_address: value.address,
        })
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

    function constrainEndDate(newEndDate)
    {
        const minEndDateAfterStartDate = { minutes: 15 };
        if (data.start_date.plus(minEndDateAfterStartDate) > newEndDate) {
            return data.start_date.plus(minEndDateAfterStartDate);
        }
        return newEndDate;
    }
    function constrainCallTime(newCallTime)
    {
        const minCallTimeBeforeStartTime = { minutes: 0 };
        if (data.start_date.minus(minCallTimeBeforeStartTime) < newCallTime) {
            return data.start_date.minus(minCallTimeBeforeStartTime);
        }
        return newCallTime;
    }
    function constrainRepeatUntil(newRepeatUntilDate)
    {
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
        })
    }

    function strToTitleCase(str) {
        return str.replace(/\w\S*/g, function(txt){return txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase();});
    }

    return (
        <FormWrapper>
            <Form onSubmit={submit}>
                <nav className="mb-6 flex w-full border-b border-gray-200" aria-label="Event form tabs" role="tablist">
                    {tabs.map(([tab, label]) => (
                        <button
                            key={tab}
                            type="button"
                            role="tab"
                            id={`event-form-tab-${tab}`}
                            aria-controls={`event-form-panel-${tab}`}
                            className={`flex-1 cursor-pointer border-b-2 px-3 py-3 text-sm font-medium ${
                                activeTab === tab
                                    ? 'border-purple-600 text-purple-600'
                                    : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'
                            }`}
                            aria-selected={activeTab === tab}
                            onClick={() => setActiveTab(tab)}
                        >
                            {label}
                        </button>
                    ))}
                </nav>
                <div
                    role="tabpanel"
                    id="event-form-panel-details"
                    aria-labelledby="event-form-tab-details"
                    className={activeTab === 'details' ? '' : 'hidden'}
                >
                <FormSection title="Event Details">
                    <div className="sm:col-span-6">
                        <Label label="Title" forInput="title" />
                        <TextInput
                            name="title"
                            value={data.title}
                            updateFn={value => setData('title', value)}
                            hasErrors={ !! errors['title'] }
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
                                value: {
                                    place_id: data.location_place_id,
                                }
                            }}
                            updateFn={setLocation}
                            hasErrors={ !! errors['location'] }
                        />
                        {errors.location_place_id && <Error>{errors.location_place_id}</Error>}
                        {errors.location_name && <Error>{errors.location_name}</Error>}
                        {errors.location_icon && <Error>{errors.location_icon}</Error>}
                        {errors.location_address && <Error>{errors.location_address}</Error>}
                    </div>

                    <div className="sm:col-span-6">
                        <Label label="Description" forInput="description" />
                        <RichTextInput value={data.description} updateFn={value => setData(data => ({ ...data, description: value }))} />
                        {errors.description && <Error>{errors.description}</Error>}
                    </div>

                    <div className="sm:col-span-4 relative z-20">
                        <Label label="Start Date" forInput="start_date" />
                        <DateCalendarInput
                            name="start_date"
                            value={data.start_date.toISO()}
                            startMonth={new Date(new Date().getFullYear(), 0)}
                            endMonth={new Date(new Date().getFullYear() + 5, 11)}
                            updateFn={setStartDate}
                            hasErrors={ !! errors.start_date }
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
                        <Help><strike>15 min before</strike> - Update: No longer required.</Help>
                    </div>

                    <div className="sm:col-span-4 relative z-10">
                        <Label label="End Date" forInput="end_date" />
                        <DateCalendarInput
                            name="end_date"
                            value={data.end_date.toISO()}
                            startMonth={new Date(new Date().getFullYear(), 0)}
                            endMonth={new Date(new Date().getFullYear() + 5, 11)}
                            updateFn={setEndDate}
                            hasErrors={ !! errors.end_date }
                        />
                        {errors.end_date && <Error>{errors.end_date}</Error>}
                        <Help>Timezone: {timezone_label}</Help>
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
                            updateFn={value => setData('is_repeating',  value)}
                        />
                    </div>

                </FormSection>

                {data.is_repeating && (
                    <FormSection title="Repeating Event Details">
                        <div className="sm:col-span-6">
                            <RadioGroup
                                label={<Label label="Repeat Every" />}
                                options={['day', 'week', 'month', 'year'].map(unit => ({ id: unit, name: strToTitleCase(unit) }))}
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
                                hasErrors={ !! errors.repeat_until }
                            />
                            {errors.repeat_until && <Error>{errors.repeat_until}</Error>}
                        </div>
                    </FormSection>
                )}

                <FormSection title="Notifications">
                    <CheckboxWithLabel
                        label={event ? 'Send "Event Updated" notification to singers?' : 'Send "Event Created" notification to singers?'}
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
                </div>
                <div
                    role="tabpanel"
                    id="event-form-panel-targeting"
                    aria-labelledby="event-form-tab-targeting"
                    className={activeTab === 'targeting' ? 'space-y-8' : 'hidden'}
                >
                    {ensembles.length > 1 && (
                        <fieldset className="bg-purple-100 border border-purple-700 p-4 rounded sm:col-span-6">
                            <legend className="text-base font-medium text-purple-600 contents">Ensemble Filter</legend>
                            <Help>
                                <div className="text-purple-700">
                                    Optional: If selected, only active members in these ensembles who also match the targeting criteria can access this event. With no ensembles selected, there is no ensemble restriction.
                                </div>
                            </Help>
                            <CheckboxGroup
                                name="ensembles"
                                options={ensembles.map(ensemble => ({ id: ensemble.id, name: ensemble.name }))}
                                value={data.ensembles}
                                updateFn={value => setData('ensembles', value)}
                            />
                            {(errors.ensembles || errors['ensembles.0']) && (
                                <Error>{errors.ensembles || errors['ensembles.0']}</Error>
                            )}
                        </fieldset>
                    )}
                    <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-6 sm:gap-y-6 lg:grid-cols-7">
                        <div className="space-y-4 sm:col-span-6 lg:col-span-4">
                            <div>
                                <h3 className="text-lg font-medium leading-6 text-gray-900">Member Targeting</h3>
                                <p className="mt-1 text-sm text-gray-500">
                                    Choose specific singers, roles, and voice parts who can access this event. Matching selections are combined; if none are selected, all active members are eligible.
                                </p>
                            </div>
                            <div>
                                <Label label="Specific Singers" />
                                <SingerSelect
                                    ariaLabel="Specific singers"
                                    multiple
                                    defaultValue={toSingerSelectOptions(event?.member_users ?? [])}
                                    updateFn={value => setData('member_singer_ids', value)}
                                />
                                {(errors.member_singer_ids || errors['member_singer_ids.0']) && (
                                    <Error>{errors.member_singer_ids || errors['member_singer_ids.0']}</Error>
                                )}
                            </div>
                            <fieldset>
                                <legend className="text-base font-medium text-gray-900">Roles</legend>
                                <Help>Active Members only</Help>
                                <CheckboxGroup
                                    name="member_role_ids"
                                    options={roles}
                                    value={data.member_role_ids}
                                    updateFn={value => setData('member_role_ids', value)}
                                    renderOption={role => <Badge>{role.name}</Badge>}
                                />
                                {(errors.member_role_ids || errors['member_role_ids.0']) && (
                                    <Error>{errors.member_role_ids || errors['member_role_ids.0']}</Error>
                                )}
                            </fieldset>
                            <fieldset>
                                <legend className="text-base font-medium text-gray-900">Voice Parts</legend>
                                <Help>Active Members only</Help>
                                <CheckboxGroup
                                    name="member_voice_part_ids"
                                    options={voiceParts.map(voicePart => ({
                                        id: voicePart.id,
                                        name: voicePart.title,
                                        colour: voicePart.colour,
                                    }))}
                                    value={data.member_voice_part_ids}
                                    updateFn={value => setData('member_voice_part_ids', value)}
                                    renderOption={voicePart => (
                                        <VoicePartTag title={voicePart.name} colour={voicePart.colour} />
                                    )}
                                />
                                {(errors.member_voice_part_ids || errors['member_voice_part_ids.0']) && (
                                    <Error>{errors.member_voice_part_ids || errors['member_voice_part_ids.0']}</Error>
                                )}
                            </fieldset>
                        </div>
                        <TargetingPreview
                            className="space-y-4 sm:col-span-6 lg:col-span-3"
                            previewUrl={previewUrl}
                            description="Members matching the current member targets and ensemble filter."
                            requestData={{
                                audience_type: 'event_members',
                                singer_ids: data.member_singer_ids,
                                role_ids: data.member_role_ids,
                                voice_part_ids: data.member_voice_part_ids,
                                ensemble_ids: data.ensembles,
                            }}
                        />
                    </div>
                </div>
                <FormFooter>
                    <ButtonLink href={event ? route('events.show', {event}) : route('events.index')}>Cancel</ButtonLink>
                    <Button intent="primary" weight="solid" type="submit" className="ml-3" disabled={processing}>Save</Button>
                </FormFooter>
            </Form>
        </FormWrapper>
    );
}

function toSingerSelectOptions(singers) {
    return singers.map(singer => ({
        value: singer.id,
        label: singer.name,
        name: singer.name,
        avatarUrl: singer.avatar_url,
        email: singer.email,
        roles: singer.membership?.roles ?? [],
    }));
}

export default EventForm;