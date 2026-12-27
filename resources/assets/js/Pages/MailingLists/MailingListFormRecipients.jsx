import React from 'react';
import Badge from '../../components/Badge';
import FormSection from '../../components/FormSection';
import TargetingPreview from '../../components/TargetingPreview';
import VoicePartTag from '../../components/VoicePartTag';
import CheckboxGroup from '../../components/inputs/CheckboxGroup';
import Error from '../../components/inputs/Error';
import Help from '../../components/inputs/Help';
import Label from '../../components/inputs/Label';
import SingerSelect from '../../components/inputs/SingerSelect';
import SingerStatus from '../../SingerStatus';
import SingerStatusTag from '../../components/SingerStatusTag';
import useRoute from '../../hooks/useRoute';

const MailingListFormRecipients = ({ data, setData, errors, list, roles, voiceParts, singerStatuses, ensembles }) => {
	const { route } = useRoute();
	const previewUrl = route('member-targeting.preview');

	return (
		<FormSection
			title="Recipients"
			description="Decide who can receive emails from this address. For chat lists, these people can also send."
			gridClassName="gap-y-8 sm:gap-y-8 lg:grid-cols-7"
		>
			{ensembles.length > 1 && (
				<fieldset className="bg-purple-100 border border-purple-700 p-4 rounded sm:col-span-6">
					<legend className="text-base font-medium text-purple-600 contents">Ensemble Filter</legend>
					<Help>
						<div className="text-purple-700">
							Optional: If selected, only active members in these ensembles who also match the targeting
							criteria can receive emails. With no ensembles selected, there is no ensemble restriction.
						</div>
					</Help>
					<CheckboxGroup
						name="recipient_ensembles"
						options={ensembles}
						value={data.recipient_ensembles}
						updateFn={value => setData('recipient_ensembles', value)}
					/>
					{errors.recipient_ensembles && <Error>{errors.recipient_ensembles}</Error>}
				</fieldset>
			)}
			<div className="space-y-4 sm:col-span-6 lg:col-span-4">
				<div>
					<Label label="Singers" />
					<SingerSelect
						ariaLabel="Singers who receive emails"
						multiple
						defaultValue={toSingerSelectOptions(list?.recipient_users)}
						updateFn={value => setData('recipient_users', value)}
					/>
					{(errors.recipient_users || errors['recipient_users.0']) && (
						<Error>{errors.recipient_users || errors['recipient_users.0']}</Error>
					)}
				</div>
				<fieldset>
					<legend className="text-base font-medium text-gray-900">Roles</legend>
					<Help>Active Members only</Help>
					<CheckboxGroup
						name="recipient_roles"
						options={roles}
						value={data.recipient_roles}
						updateFn={value => setData('recipient_roles', value)}
						renderOption={role => <Badge>{role.name}</Badge>}
					/>
					{(errors.recipient_roles || errors['recipient_roles.0']) && (
						<Error>{errors.recipient_roles || errors['recipient_roles.0']}</Error>
					)}
				</fieldset>
				<fieldset>
					<legend className="text-base font-medium text-gray-900">Voice Parts</legend>
					<Help>Active Members only</Help>
					<CheckboxGroup
						name="recipient_voice_parts"
						options={voiceParts.map(part => ({ id: part.id, name: part.title, colour: part.colour }))}
						value={data.recipient_voice_parts}
						updateFn={value => setData('recipient_voice_parts', value)}
						renderOption={voicePart => <VoicePartTag title={voicePart.name} colour={voicePart.colour} />}
					/>
					{(errors.recipient_voice_parts || errors['recipient_voice_parts.0']) && (
						<Error>{errors.recipient_voice_parts || errors['recipient_voice_parts.0']}</Error>
					)}
				</fieldset>
				<fieldset>
					<legend className="text-base font-medium text-gray-900">Singer Statuses</legend>
					<CheckboxGroup
						name="recipient_singer_statuses"
						options={singerStatuses}
						value={data.recipient_singer_statuses}
						updateFn={value => setData('recipient_singer_statuses', value)}
						renderOption={renderSingerStatusOption}
					/>
					{(errors.recipient_singer_statuses || errors['recipient_singer_statuses.0']) && (
						<Error>{errors.recipient_singer_statuses || errors['recipient_singer_statuses.0']}</Error>
					)}
				</fieldset>
			</div>
			<TargetingPreview
				className="space-y-4 sm:col-span-6 lg:col-span-3"
				previewUrl={previewUrl}
				description="Members matching the current recipient targets and ensemble filter."
				requestData={{
					audience_type: 'mailing_list_recipients',
					singer_ids: data.recipient_users,
					role_ids: data.recipient_roles,
					voice_part_ids: data.recipient_voice_parts,
					singer_statuses: data.recipient_singer_statuses,
					ensemble_ids: data.recipient_ensembles,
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

export default MailingListFormRecipients;
