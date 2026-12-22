import React from 'react';
import useRoute from '../../hooks/useRoute';
import Badge from '../../components/Badge';
import CheckboxGroup from '../../components/inputs/CheckboxGroup';
import Error from '../../components/inputs/Error';
import Help from '../../components/inputs/Help';
import Label from '../../components/inputs/Label';
import SingerSelect from '../../components/inputs/SingerSelect';
import TargetingPreview from '../../components/TargetingPreview';
import VoicePartTag from '../../components/VoicePartTag';

const PollFormTargeting = ({ data, setData, errors, poll, ensembles, roles, voiceParts }) => {
	const { route } = useRoute();

	return (
		<div className="space-y-8">
			{ensembles.length > 1 && (
				<fieldset className="rounded border border-purple-700 bg-purple-100 p-4 sm:col-span-6">
					<legend className="contents text-base font-medium text-purple-600">Ensemble Filter</legend>
					<Help>
						<div className="text-purple-700">
							Optional: If selected, only active members in these ensembles who also match the targeting
							criteria can view this poll. With no ensembles selected, there is no ensemble restriction.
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
			<div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-6 sm:gap-y-6 lg:grid-cols-7">
				<div className="space-y-4 sm:col-span-6 lg:col-span-4">
					<div>
						<h3 className="text-lg font-medium leading-6 text-gray-900">Member Targeting</h3>
						<p className="mt-1 text-sm text-gray-500">
							Choose specific singers, roles, and voice parts who can view this poll. Matching selections
							are combined; if none are selected, all active members are eligible.
						</p>
					</div>
					<div>
						<Label label="Specific Singers" />
						<SingerSelect
							ariaLabel="Specific singers"
							multiple
							defaultValue={toSingerSelectOptions(poll?.member_users ?? [])}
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
					previewUrl={route('member-targeting.preview')}
					description="Members matching the current member targets and ensemble filter."
					requestData={{
						audience_type: 'poll_members',
						singer_ids: data.member_singer_ids,
						role_ids: data.member_role_ids,
						voice_part_ids: data.member_voice_part_ids,
						ensemble_ids: data.ensemble_ids,
					}}
				/>
			</div>
		</div>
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

export default PollFormTargeting;
