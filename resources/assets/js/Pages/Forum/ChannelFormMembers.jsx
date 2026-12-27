import React from 'react';
import Badge from '../../components/Badge';
import CheckboxGroup from '../../components/inputs/CheckboxGroup';
import Error from '../../components/inputs/Error';
import FormSection from '../../components/FormSection';
import Help from '../../components/inputs/Help';
import Label from '../../components/inputs/Label';
import SingerSelect from '../../components/inputs/SingerSelect';
import TargetingPreview from '../../components/TargetingPreview';
import VoicePartTag from '../../components/VoicePartTag';

const ChannelFormMembers = ({ category, data, setData, errors, ensembles, roles, voiceParts, previewRoute }) => (
	<div className="space-y-8">
		{ensembles.length > 1 && (
			<fieldset className="rounded border border-purple-700 bg-purple-100 p-4 sm:col-span-6">
				<legend className="contents text-base font-medium text-purple-600">Ensemble Filter</legend>
				<Help>
					<div className="text-purple-700">
						Optional: If selected, only active members in these ensembles who also match the targeting
						criteria can access this channel. With no ensembles selected, there is no ensemble restriction.
					</div>
				</Help>
				<CheckboxGroup
					name="ensemble_ids"
					options={ensembles.map(ensemble => ({ id: ensemble.id, name: ensemble.name }))}
					value={data.ensemble_ids}
					updateFn={value => setData('ensemble_ids', value)}
				/>
				{(errors.ensemble_ids || errors['ensemble_ids.0']) && (
					<Error>{errors.ensemble_ids || errors['ensemble_ids.0']}</Error>
				)}
			</fieldset>
		)}
		<FormSection
			title="Channel Moderators"
			description="These singers can moderate this channel and its topics and replies, regardless of the member targeting rules. Leave this blank to restrict moderation to members with the Admin role."
		>
			<div className="sm:col-span-6">
				<Label label="Specific Singers" />
				<SingerSelect
					ariaLabel="Channel moderators"
					multiple
					defaultValue={toSingerSelectOptions(category?.moderators)}
					updateFn={value => setData('moderator_ids', value)}
				/>
				{(errors.moderator_ids || errors['moderator_ids.0']) && (
					<Error>{errors.moderator_ids || errors['moderator_ids.0']}</Error>
				)}
			</div>
		</FormSection>
		<div className="pt-4 sm:pt-8">
			<div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-6 sm:gap-y-6 lg:grid-cols-7">
				<div className="space-y-4 sm:col-span-6 lg:col-span-4">
					<div>
						<h3 className="text-lg font-medium leading-6 text-gray-900">Member Targeting</h3>
						<p className="mt-1 text-sm text-gray-500">
							Choose specific singers, roles, and voice parts who can access this channel. Matching
							selections are combined; if none are selected, all active members are eligible.
						</p>
					</div>
					<div>
						<Label label="Specific Singers" />
						<SingerSelect
							ariaLabel="Specific singers"
							multiple
							defaultValue={toSingerSelectOptions(category?.member_users)}
							updateFn={value => setData('member_singer_ids', value)}
						/>
						{(errors.member_singer_ids || errors['member_singer_ids.0']) && (
							<Error>{errors.member_singer_ids || errors['member_singer_ids.0']}</Error>
						)}
					</div>
					<fieldset>
						<legend className="text-base font-medium text-gray-900">Roles</legend>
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
					previewUrl={previewRoute}
					requestData={{
						member_singer_ids: data.member_singer_ids,
						member_role_ids: data.member_role_ids,
						member_voice_part_ids: data.member_voice_part_ids,
						ensemble_ids: data.ensemble_ids,
					}}
					description="Active members matching the current member targets and ensemble filter."
					activeMembersOnly
				/>
			</div>
		</div>
	</div>
);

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

export default ChannelFormMembers;
