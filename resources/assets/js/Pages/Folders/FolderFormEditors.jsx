import React from 'react';
import Badge from '../../components/Badge';
import FormSection from '../../components/FormSection';
import TargetingPreview from '../../components/TargetingPreview';
import CheckboxGroup from '../../components/inputs/CheckboxGroup';
import Error from '../../components/inputs/Error';
import Help from '../../components/inputs/Help';
import Label from '../../components/inputs/Label';
import SingerSelect from '../../components/inputs/SingerSelect';
import VoicePartTag from '../../components/VoicePartTag';
import { renderSingerStatusOption, toSingerSelectOptions } from './FolderFormUtils';

const FolderFormEditors = ({
	data,
	setData,
	errors,
	folder,
	ensembles,
	roles,
	voiceParts,
	singerStatuses,
	previewUrl,
}) => (
	<FormSection
		title="Editing Permissions"
		description="Choose which members can edit this folder."
		gridClassName="gap-y-8 sm:gap-y-8 lg:grid-cols-7"
	>
		{ensembles.length > 1 && (
			<fieldset className="bg-purple-100 border border-purple-700 p-4 rounded sm:col-span-6">
				<legend className="text-base font-medium text-purple-600 contents">Ensemble Filter</legend>
				<Help>
					<div className="text-purple-700">
						Optional: If selected, only active members in these ensembles who also match the targeting
						criteria can edit this folder. With no ensembles selected, there is no ensemble restriction.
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
					Choose specific singers, roles, voice parts, or singer statuses. If none are selected, members with
					folder update access and Admins can edit this folder.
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
					options={voiceParts.map(part => ({ id: part.id, name: part.title, colour: part.colour }))}
					value={data.editor_voice_parts}
					updateFn={value => setData('editor_voice_parts', value)}
					renderOption={voicePart => <VoicePartTag title={voicePart.name} colour={voicePart.colour} />}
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
);

export default FolderFormEditors;
