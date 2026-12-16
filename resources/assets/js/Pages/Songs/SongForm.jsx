import React, { useState } from 'react';
import { useForm } from '@inertiajs/react';
import FormSection from '../../components/FormSection';
import Label from '../../components/inputs/Label';
import TextInput from '../../components/inputs/TextInput';
import Error from '../../components/inputs/Error';
import CheckboxGroup from '../../components/inputs/CheckboxGroup';
import RadioGroup from '../../components/inputs/RadioGroup';
import Help from '../../components/inputs/Help';
import Select from '../../components/inputs/Select';
import ButtonLink from '../../components/inputs/ButtonLinkV2';
import Button from '../../components/inputs/ButtonV2';
import Form from '../../components/Form';
import FormFooter from '../../components/FormFooter';
import CheckboxWithLabel from '../../components/inputs/CheckboxWithLabel';
import SongStatus from '../../SongStatus';
import SingerStatus from '../../SingerStatus';
import RichTextInput from '../../components/inputs/RichTextInput';
import TextareaInput from '../../components/inputs/TextareaInput';
import FormWrapper from '../../components/FormWrapper';
import useRoute from '../../hooks/useRoute';
import Badge from '../../components/Badge';
import TargetingPreview from '../../components/TargetingPreview';
import VoicePartTag from '../../components/VoicePartTag';
import SingerStatusTag from '../../components/SingerStatusTag';
import SingerSelect from '../../components/inputs/SingerSelect';
 
const SongForm = ({ categories, statuses, pitches, song, ensembles, roles = [], voiceParts = [], singerStatuses = [] }) => {
	const { route } = useRoute();
	const [activeTab, setActiveTab] = useState('details');
	const tabs = [
		['details', 'Details'],
		['targeting', 'Member Targeting'],
	];

	const { data, setData, post, put, processing, errors } = useForm({
		title: song?.title ?? '',
		description: song?.description ?? '',
		categories: song?.categories.map(category => category.id) ?? [],
		ensembles: song?.ensembles.map(ensemble => ensemble.id) ?? [],
		member_singer_ids: song?.member_users?.map(singer => singer.id) ?? [],
		member_role_ids: song?.member_roles?.map(role => role.id) ?? [],
		member_voice_part_ids: song?.member_voice_parts?.map(voicePart => voicePart.id) ?? [],
		member_singer_statuses: song?.member_singer_statuses?.map(status => status.memberable_id) ?? [],
		status: song?.status.id ?? null,
		pitch_blown: song?.pitch_blown ?? 0,
		...(song ? { send_notification: false, notification_message: '' } : { send_notification: true }),
	});

	function submit(e) {
		e.preventDefault();
		const options = {
			onError: validationErrors => setActiveTab(
				Object.keys(validationErrors).some(field => field.startsWith('ensembles') || field.startsWith('member_'))
					? 'targeting'
					: 'details'
			),
		};

		song ? put(route('songs.update', { song }), options) : post(route('songs.store'), options);
	}
	const previewUrl = route('member-targeting.preview');

	return (
		<FormWrapper>
			<Form onSubmit={submit}>
				<nav className="mb-6 flex border-b border-gray-200" role="tablist" aria-label="Song form sections">
					{tabs.map(([tab, label]) => (
						<button
							key={tab}
							type="button"
							role="tab"
							id={`song-form-tab-${tab}`}
							aria-controls={`song-form-panel-${tab}`}
							aria-selected={activeTab === tab}
							className={`flex-1 cursor-pointer border-b-2 px-3 py-3 text-sm font-medium ${
								activeTab === tab
									? 'border-purple-600 text-purple-600'
									: 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'
							}`}
							onClick={() => setActiveTab(tab)}
						>
							{label}
						</button>
					))}
				</nav>
				<div
					role="tabpanel"
					id="song-form-panel-details"
					aria-labelledby="song-form-tab-details"
					className={activeTab === 'details' ? '' : 'hidden'}
				>
				<FormSection title="Song Details">
					<div className="sm:col-span-6">
						<Label label="Song Title" forInput="title" />
						<TextInput
							name="title"
							value={data.title}
							updateFn={value => setData('title', value)}
							hasErrors={!!errors['title']}
						/>
						{errors.title && <Error>{errors.title}</Error>}
					</div>

					<div className="sm:col-span-6">
						<Label label="Description" forInput="description" />
						<RichTextInput
							value={data.description}
							updateFn={value => setData(data => ({ ...data, description: value }))}
						/>
						{errors.description && <Error>{errors.description}</Error>}
					</div>

					<div className="sm:col-span-6">
						<Label label="Category" forInput="categories" />
						<CheckboxGroup
							name="categories"
							options={categories.map(category => ({ id: category.id, name: category.title }))}
							value={data.categories}
							updateFn={value => setData('categories', value)}
							renderOption={category => <Badge>{category.name}</Badge>}
						/>
					</div>

					<div className="sm:col-span-6">
						<RadioGroup
							label={<Label label="Song Status" />}
							options={statuses.map(status => ({
								id: status.id,
								name: SongStatus.statuses[status.slug].title,
								textColour: SongStatus.statuses[status.slug].textColour,
								colour: SongStatus.statuses[status.slug].textColour,
								icon: SongStatus.statuses[status.slug].icon,
							}))}
							selected={data.status}
							setSelected={value => setData('status', value)}
						/>
						<Help>Songs are hidden from general members when they are "Pending".</Help>
						{errors.status && <Error>{errors.status}</Error>}
					</div>

					<div className="sm:col-span-6">
						<Label label="Pitch Blown" forInput="pitch_blown" />
						<Select
							name="pitch_blown"
							options={Object.entries(pitches)
								.sort((a, b) => parseFloat(a) - parseFloat(b))
								.map(([key, pitch]) => ({
									key: key,
									label: pitch,
								}))}
							value={data.pitch_blown}
							updateFn={value => setData('pitch_blown', value)}
						/>
					</div>
				</FormSection>

				<FormSection title="Notifications">
					<CheckboxWithLabel
						label={song ? 'Send "Song Updated" notification to singers?' : 'Send "Song Uploaded" notification to singers?'}
						id="send_notification"
						name="send_notification"
						value={true}
						checked={data.send_notification}
						onChange={e => setData('send_notification', e.target.checked)}
						className="mr-8 mb-4"
					/>
					{song && data.send_notification && (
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
					id="song-form-panel-targeting"
					aria-labelledby="song-form-tab-targeting"
					className={activeTab === 'targeting' ? 'space-y-8' : 'hidden'}
				>
					{ensembles.length > 1 && (
						<fieldset className="rounded border border-purple-700 bg-purple-100 p-4">
							<legend className="contents text-base font-medium text-purple-600">Ensembles</legend>
							<Help>
								<div className="text-purple-700">
									Optional: If selected, only active members in these ensembles who also match the targeting criteria can view this song. With no ensembles selected, there is no ensemble restriction.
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
									Choose specific singers, roles, voice parts, and singer statuses who can view this song. Matching selections are combined; if none are selected, all active members are eligible.
								</p>
							</div>
							<div>
								<Label label="Specific Singers" />
								<SingerSelect
									ariaLabel="Specific singers"
									multiple
									defaultValue={toSingerSelectOptions(song?.member_users ?? [])}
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
									renderOption={voicePart => <VoicePartTag title={voicePart.name} colour={voicePart.colour} />}
								/>
								{(errors.member_voice_part_ids || errors['member_voice_part_ids.0']) && (
									<Error>{errors.member_voice_part_ids || errors['member_voice_part_ids.0']}</Error>
								)}
							</fieldset>
							<fieldset>
								<legend className="text-base font-medium text-gray-900">Singer Statuses</legend>
								<CheckboxGroup
									name="member_singer_statuses"
									options={singerStatuses}
									value={data.member_singer_statuses}
									updateFn={value => setData('member_singer_statuses', value)}
									renderOption={renderSingerStatusOption}
								/>
								{(errors.member_singer_statuses || errors['member_singer_statuses.0']) && (
									<Error>{errors.member_singer_statuses || errors['member_singer_statuses.0']}</Error>
								)}
							</fieldset>
						</div>
						<TargetingPreview
							className="space-y-4 sm:col-span-6 lg:col-span-3"
							previewUrl={previewUrl}
							description="Members matching the current song targeting criteria and ensemble selection."
							requestData={{
								audience_type: 'song_members',
								singer_ids: data.member_singer_ids,
								role_ids: data.member_role_ids,
								voice_part_ids: data.member_voice_part_ids,
								singer_statuses: data.member_singer_statuses,
								ensemble_ids: data.ensembles,
							}}
						/>
					</div>
				</div>

				<FormFooter>
					<ButtonLink href={song ? route('songs.show', { song }) : route('songs.index')}>Cancel</ButtonLink>
					<Button intent="primary" weight="solid" type="submit" className="ml-3" disabled={processing}>
						Save
					</Button>
				</FormFooter>
			</Form>
		</FormWrapper>
	);
};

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

function renderSingerStatusOption(status) {
	return <SingerStatusTag status={new SingerStatus(status.slug)} withLabel />;
}

export default SongForm;
