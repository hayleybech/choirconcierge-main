import React from 'react';
import FormSection from '../../components/FormSection';
import TargetingPreview from '../../components/TargetingPreview';
import VoicePartTag from '../../components/VoicePartTag';
import Badge from '../../components/Badge';
import CheckboxGroup from '../../components/inputs/CheckboxGroup';
import Error from '../../components/inputs/Error';
import Help from '../../components/inputs/Help';
import Label from '../../components/inputs/Label';
import SingerSelect from '../../components/inputs/SingerSelect';
import SingerStatus from '../../SingerStatus';
import SingerStatusTag from '../../components/SingerStatusTag';
import useRoute from '../../hooks/useRoute';

const MailingListFormSenders = ({ data, setData, errors, list, roles, voiceParts, singerStatuses, ensembles }) => {
	const { route } = useRoute();
	const previewUrl = route('member-targeting.preview');

	if (data.list_type !== 'distribution') {
		return (
			<FormSection title="Senders" description="Only Mailout lists have separately configured senders.">
				<p className="sm:col-span-6 text-sm text-gray-500">
					Public and Chat list sender permissions are determined by the list type; Chat recipients can also
					send.
				</p>
			</FormSection>
		);
	}

	return (
		<FormSection
			title="Senders"
			description="Add people who can send emails to this address."
			gridClassName="gap-y-8 sm:gap-y-8 lg:grid-cols-7"
		>
			{ensembles.length > 1 && (
				<fieldset className="bg-purple-100 border border-purple-700 p-4 rounded sm:col-span-6">
					<legend className="text-base font-medium text-purple-600 contents">Ensemble Filter</legend>
					<Help>
						<div className="text-purple-700">
							Optional: If selected, only active members in these ensembles who also match the targeting
							criteria can send emails. With no ensembles selected, there is no ensemble restriction.
						</div>
					</Help>
					<CheckboxGroup
						name="sender_ensembles"
						options={ensembles}
						value={data.sender_ensembles}
						updateFn={value => setData('sender_ensembles', value)}
					/>
					{errors.sender_ensembles && <Error>{errors.sender_ensembles}</Error>}
				</fieldset>
			)}
			<div className="space-y-4 sm:col-span-6 lg:col-span-4">
				<div>
					<Label label="Singers" />
					<SingerSelect
						ariaLabel="Singers who can send emails"
						multiple
						defaultValue={toSingerSelectOptions(list?.sender_users)}
						updateFn={value => setData('sender_users', value)}
					/>
					{(errors.sender_users || errors['sender_users.0']) && (
						<Error>{errors.sender_users || errors['sender_users.0']}</Error>
					)}
				</div>
				<fieldset>
					<legend className="text-base font-medium text-gray-900">Roles</legend>
					<Help>Active Members only</Help>
					<CheckboxGroup
						name="sender_roles"
						options={roles}
						value={data.sender_roles}
						updateFn={value => setData('sender_roles', value)}
						renderOption={role => <Badge>{role.name}</Badge>}
					/>
					{(errors.sender_roles || errors['sender_roles.0']) && (
						<Error>{errors.sender_roles || errors['sender_roles.0']}</Error>
					)}
				</fieldset>
				<fieldset>
					<legend className="text-base font-medium text-gray-900">Voice Parts</legend>
					<Help>Active Members only</Help>
					<CheckboxGroup
						name="sender_voice_parts"
						options={voiceParts.map(part => ({ id: part.id, name: part.title, colour: part.colour }))}
						value={data.sender_voice_parts}
						updateFn={value => setData('sender_voice_parts', value)}
						renderOption={voicePart => <VoicePartTag title={voicePart.name} colour={voicePart.colour} />}
					/>
					{(errors.sender_voice_parts || errors['sender_voice_parts.0']) && (
						<Error>{errors.sender_voice_parts || errors['sender_voice_parts.0']}</Error>
					)}
				</fieldset>
				<fieldset>
					<legend className="text-base font-medium text-gray-900">Singer Statuses</legend>
					<CheckboxGroup
						name="sender_singer_statuses"
						options={singerStatuses}
						value={data.sender_singer_statuses}
						updateFn={value => setData('sender_singer_statuses', value)}
						renderOption={renderSingerStatusOption}
					/>
					{(errors.sender_singer_statuses || errors['sender_singer_statuses.0']) && (
						<Error>{errors.sender_singer_statuses || errors['sender_singer_statuses.0']}</Error>
					)}
				</fieldset>
			</div>
			<TargetingPreview
				className="space-y-4 sm:col-span-6 lg:col-span-3"
				previewUrl={previewUrl}
				description="Members matching the current sender targets and ensemble filter."
				requestData={{
					audience_type: 'mailing_list_senders',
					singer_ids: data.sender_users,
					role_ids: data.sender_roles,
					voice_part_ids: data.sender_voice_parts,
					singer_statuses: data.sender_singer_statuses,
					ensemble_ids: data.sender_ensembles,
				}}
			/>
		</FormSection>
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

export default MailingListFormSenders;
