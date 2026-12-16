import React, { useState } from 'react';
import { useForm } from '@inertiajs/react';
import SingerStatus from '../../SingerStatus';
import Badge from '../../components/Badge';
import SingerStatusTag from '../../components/SingerStatusTag';
import FormSection from '../../components/FormSection';
import FormFooter from '../../components/FormFooter';
import Form from '../../components/Form';
import FormWrapper from '../../components/FormWrapper';
import TargetingPreview from '../../components/TargetingPreview';
import Button from '../../components/inputs/ButtonV2';
import ButtonLink from '../../components/inputs/ButtonLinkV2';
import CheckboxGroup from '../../components/inputs/CheckboxGroup';
import Error from '../../components/inputs/Error';
import Help from '../../components/inputs/Help';
import Label from '../../components/inputs/Label';
import SingerSelect from '../../components/inputs/SingerSelect';
import TextInput from '../../components/inputs/TextInput';
import VoicePartTag from '../../components/VoicePartTag';
import useRoute from '../../hooks/useRoute';

const FolderForm = ({ folder, ensembles = [], roles = [], voiceParts = [], singerStatuses = [] }) => {
	const { route } = useRoute();
	const requestedTab = new URLSearchParams(window.location.search).get('tab');
	const [activeTab, setActiveTab] = useState(() => {
		if (requestedTab === 'editors') {
			return 'editors';
		}

		return ['viewers', 'targeting'].includes(requestedTab) ? 'viewers' : 'details';
	});
	const tabs = [
		['details', 'Details'],
		['viewers', 'Viewers'],
		['editors', 'Editors'],
	];
	const { data, setData, post, put, processing, errors } = useForm({
		title: folder?.title ?? '',
		ensembles: folder?.ensembles?.map(ensemble => ensemble.id) ?? [],
		viewer_users: folder?.viewer_users?.map(user => user.id) ?? [],
		viewer_roles: folder?.viewer_roles?.map(role => role.id) ?? [],
		viewer_voice_parts: folder?.viewer_voice_parts?.map(part => part.id) ?? [],
		viewer_singer_statuses: folder?.viewer_singer_statuses?.map(status => status.viewer_id) ?? [],
		editor_users: folder?.editor_users?.map(user => user.id) ?? [],
		editor_roles: folder?.editor_roles?.map(role => role.id) ?? [],
		editor_voice_parts: folder?.editor_voice_parts?.map(part => part.id) ?? [],
		editor_singer_statuses: folder?.editor_singer_statuses?.map(status => status.editor_id) ?? [],
	});
	const previewUrl = route('member-targeting.preview');

	function submit(event) {
		event.preventDefault();
		const options = {
			onError: validationErrors => {
				if (validationErrors.title) {
					setActiveTab('details');
					return;
				}

				setActiveTab(
					Object.keys(validationErrors).some(field => field.startsWith('editor_')) ? 'editors' : 'viewers'
				);
			},
		};

		if (folder) {
			put(route('folders.update', { folder }), options);
			return;
		}

		post(route('folders.store'), options);
	}

	return (
		<FormWrapper>
			<Form onSubmit={submit} noValidate>
				<nav
					className="mb-6 flex w-full border-b border-gray-200"
					aria-label="Folder form tabs"
					role="tablist"
				>
					{tabs.map(([tab, label]) => (
						<button
							key={tab}
							type="button"
							role="tab"
							id={`folder-form-tab-${tab}`}
							aria-controls={`folder-form-panel-${tab}`}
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
					id="folder-form-panel-details"
					aria-labelledby="folder-form-tab-details"
					className={activeTab === 'details' ? '' : 'hidden'}
				>
					<FormSection title="Details" description="Set a title for this folder.">
						<div className="sm:col-span-6">
							<Label label="Title" forInput="title" />
							<TextInput
								name="title"
								value={data.title}
								updateFn={value => setData('title', value)}
								hasErrors={!!errors.title}
								required={activeTab === 'details'}
							/>
							{errors.title && <Error>{errors.title}</Error>}
						</div>
					</FormSection>
				</div>

				<div
					role="tabpanel"
					id="folder-form-panel-viewers"
					aria-labelledby="folder-form-tab-viewers"
					className={activeTab === 'viewers' ? '' : 'hidden'}
				>
					<FormSection
							title="Viewing Permissions"
							description="Choose which members can view this folder."
							gridClassName="gap-y-8 sm:gap-y-8 lg:grid-cols-7"
					>
						{ensembles.length > 1 && (
							<fieldset className="bg-purple-100 border border-purple-700 p-4 rounded sm:col-span-6">
								<legend className="text-base font-medium text-purple-600 contents">
									Ensemble Filter
								</legend>
								<Help>
									<div className="text-purple-700">
										Optional: If selected, only active members in these ensembles who also match the
										targeting criteria can view this folder. With no ensembles selected, there is no
										ensemble restriction.
									</div>
								</Help>
								<CheckboxGroup
									name="ensembles"
									options={ensembles.map(ensemble => ({ id: ensemble.id, name: ensemble.name }))}
									value={data.ensembles}
									updateFn={value => setData('ensembles', value)}
								/>
								{errors.ensembles && <Error>{errors.ensembles}</Error>}
							</fieldset>
						)}

						<div className="space-y-4 sm:col-span-6 lg:col-span-4">
							<div>
								<h4 className="text-base font-medium text-gray-900">Viewing Permissions</h4>
								<p className="mt-1 text-sm text-gray-500">
									Choose specific singers, roles, voice parts, or singer statuses. If none are
									selected, members with folder view access and Admins can view this folder.
								</p>
							</div>
							<div>
								<Label label="Specific Singers" />
								<SingerSelect
									ariaLabel="Singers who can view"
									multiple
									defaultValue={toSingerSelectOptions(folder?.viewer_users)}
									updateFn={value => setData('viewer_users', value)}
								/>
								{(errors.viewer_users || errors['viewer_users.0']) && (
									<Error>{errors.viewer_users || errors['viewer_users.0']}</Error>
								)}
							</div>
							<fieldset>
								<legend className="text-base font-medium text-gray-900">Roles</legend>
								<CheckboxGroup
									name="viewer_roles"
									options={roles}
									value={data.viewer_roles}
									updateFn={value => setData('viewer_roles', value)}
									renderOption={role => <Badge>{role.name}</Badge>}
								/>
								{(errors.viewer_roles || errors['viewer_roles.0']) && (
									<Error>{errors.viewer_roles || errors['viewer_roles.0']}</Error>
								)}
							</fieldset>
							<fieldset>
								<legend className="text-base font-medium text-gray-900">Voice Parts</legend>
								<CheckboxGroup
									name="viewer_voice_parts"
									options={voiceParts.map(part => ({
										id: part.id,
										name: part.title,
										colour: part.colour,
									}))}
									value={data.viewer_voice_parts}
									updateFn={value => setData('viewer_voice_parts', value)}
									renderOption={voicePart => (
										<VoicePartTag title={voicePart.name} colour={voicePart.colour} />
									)}
								/>
								{(errors.viewer_voice_parts || errors['viewer_voice_parts.0']) && (
									<Error>{errors.viewer_voice_parts || errors['viewer_voice_parts.0']}</Error>
								)}
							</fieldset>
							<fieldset>
								<legend className="text-base font-medium text-gray-900">Singer Statuses</legend>
								<CheckboxGroup
									name="viewer_singer_statuses"
									options={singerStatuses}
									value={data.viewer_singer_statuses}
									updateFn={value => setData('viewer_singer_statuses', value)}
									renderOption={renderSingerStatusOption}
								/>
								{(errors.viewer_singer_statuses || errors['viewer_singer_statuses.0']) && (
									<Error>{errors.viewer_singer_statuses || errors['viewer_singer_statuses.0']}</Error>
								)}
							</fieldset>
						</div>
						<TargetingPreview
							className="space-y-4 sm:col-span-6 lg:col-span-3"
							previewUrl={previewUrl}
							description="Members matching the current viewing targets and ensemble filter."
							requestData={{
								audience_type: 'folder_viewers',
								singer_ids: data.viewer_users,
								role_ids: data.viewer_roles,
								voice_part_ids: data.viewer_voice_parts,
								singer_statuses: data.viewer_singer_statuses,
								ensemble_ids: data.ensembles,
							}}
						/>
					</FormSection>
				</div>

				<div
					role="tabpanel"
					id="folder-form-panel-editors"
					aria-labelledby="folder-form-tab-editors"
					className={activeTab === 'editors' ? '' : 'hidden'}
				>
					<FormSection
							title="Editing Permissions"
							description="Choose which members can edit this folder."
							gridClassName="gap-y-8 sm:gap-y-8 lg:grid-cols-7"
					>
						{ensembles.length > 1 && (
							<fieldset className="bg-purple-100 border border-purple-700 p-4 rounded sm:col-span-6">
								<legend className="text-base font-medium text-purple-600 contents">
									Ensemble Filter
								</legend>
								<Help>
									<div className="text-purple-700">
										Optional: If selected, only active members in these ensembles who also match the
										targeting criteria can edit this folder. With no ensembles selected, there is no
										ensemble restriction.
									</div>
								</Help>
								<CheckboxGroup
									name="editor_ensembles"
									options={ensembles.map(ensemble => ({ id: ensemble.id, name: ensemble.name }))}
									value={data.ensembles}
									updateFn={value => setData('ensembles', value)}
								/>
								{errors.ensembles && <Error>{errors.ensembles}</Error>}
							</fieldset>
						)}
						<div className="space-y-4 sm:col-span-6 lg:col-span-4">
							<div>
								<h4 className="text-base font-medium text-gray-900">Editing Permissions</h4>
								<p className="mt-1 text-sm text-gray-500">
									Choose specific singers, roles, voice parts, or singer statuses. If none are
									selected, members with folder update access and Admins can edit this folder.
								</p>
							</div>
							<div>
								<Label label="Specific Singers" />
								<SingerSelect
									ariaLabel="Singers who can edit"
									multiple
									defaultValue={toSingerSelectOptions(folder?.editor_users)}
									updateFn={value => setData('editor_users', value)}
								/>
								{(errors.editor_users || errors['editor_users.0']) && (
									<Error>{errors.editor_users || errors['editor_users.0']}</Error>
								)}
							</div>
							<fieldset>
								<legend className="text-base font-medium text-gray-900">Roles</legend>
								<CheckboxGroup
									name="editor_roles"
									options={roles}
									value={data.editor_roles}
									updateFn={value => setData('editor_roles', value)}
									renderOption={role => <Badge>{role.name}</Badge>}
								/>
								{(errors.editor_roles || errors['editor_roles.0']) && (
									<Error>{errors.editor_roles || errors['editor_roles.0']}</Error>
								)}
							</fieldset>
							<fieldset>
								<legend className="text-base font-medium text-gray-900">Voice Parts</legend>
								<CheckboxGroup
									name="editor_voice_parts"
									options={voiceParts.map(part => ({
										id: part.id,
										name: part.title,
										colour: part.colour,
									}))}
									value={data.editor_voice_parts}
									updateFn={value => setData('editor_voice_parts', value)}
									renderOption={voicePart => (
										<VoicePartTag title={voicePart.name} colour={voicePart.colour} />
									)}
								/>
								{(errors.editor_voice_parts || errors['editor_voice_parts.0']) && (
									<Error>{errors.editor_voice_parts || errors['editor_voice_parts.0']}</Error>
								)}
							</fieldset>
							<fieldset>
								<legend className="text-base font-medium text-gray-900">Singer Statuses</legend>
								<CheckboxGroup
									name="editor_singer_statuses"
									options={singerStatuses}
									value={data.editor_singer_statuses}
									updateFn={value => setData('editor_singer_statuses', value)}
									renderOption={renderSingerStatusOption}
								/>
								{(errors.editor_singer_statuses || errors['editor_singer_statuses.0']) && (
									<Error>{errors.editor_singer_statuses || errors['editor_singer_statuses.0']}</Error>
								)}
							</fieldset>
						</div>
						<TargetingPreview
							className="space-y-4 sm:col-span-6 lg:col-span-3"
							previewUrl={previewUrl}
							description="Members matching the current editing targets and ensemble filter."
							requestData={{
								audience_type: 'folder_editors',
								singer_ids: data.editor_users,
								role_ids: data.editor_roles,
								voice_part_ids: data.editor_voice_parts,
								singer_statuses: data.editor_singer_statuses,
								ensemble_ids: data.ensembles,
							}}
						/>
					</FormSection>
				</div>

				<FormFooter>
					<ButtonLink href={route('folders.index')}>Cancel</ButtonLink>
					<Button intent="primary" weight="solid" type="submit" className="ml-3" disabled={processing}>
						Save
					</Button>
				</FormFooter>
			</Form>
		</FormWrapper>
	);
};

function toSingerSelectOptions(singers) {
	return (
		singers?.map(singer => ({
			value: singer.id,
			label: singer.name,
			name: singer.name,
			avatarUrl: singer.avatar_url,
			email: singer.email,
			roles: singer.membership?.roles ?? [],
		})) ?? null
	);
}

function renderSingerStatusOption(status) {
	return <SingerStatusTag status={new SingerStatus(status.slug)} withLabel />;
}

export default FolderForm;
