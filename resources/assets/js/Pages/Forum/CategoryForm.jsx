import React, { useState } from 'react';
import { useForm } from '@inertiajs/react';
import Badge from '../../components/Badge';
import TargetingPreview from '../../components/TargetingPreview';
import VoicePartTag from '../../components/VoicePartTag';
import Button from '../../components/inputs/ButtonV2';
import ButtonLink from '../../components/inputs/ButtonLinkV2';
import CheckboxGroup from '../../components/inputs/CheckboxGroup';
import ColourPicker from '../../components/inputs/ColourPicker';
import Error from '../../components/inputs/Error';
import Form from '../../components/Form';
import FormFooter from '../../components/FormFooter';
import FormSection from '../../components/FormSection';
import FormWrapper from '../../components/FormWrapper';
import Help from '../../components/inputs/Help';
import Label from '../../components/inputs/Label';
import SingerSelect from '../../components/inputs/SingerSelect';
import TextInput from '../../components/inputs/TextInput';
import TextareaInput from '../../components/inputs/TextareaInput';
import useRoute from '../../hooks/useRoute';

const CategoryForm = ({ category, ensembles, roles = [], voiceParts = [] }) => {
	const { route } = useRoute();
	const [activeTab, setActiveTab] = useState(() =>
		new URLSearchParams(window.location.search).get('tab') === 'members' ? 'members' : 'about'
	);
	const tabs = [
		['about', 'About'],
		['members', 'Members'],
	];
	const { data, setData, post, put, processing, errors } = useForm({
		title: category?.title ?? '',
		colour: category?.colour ?? 'blue',
		description: category?.description ?? '',
		ensemble_ids: category?.ensembles?.map(ensemble => ensemble.id) ?? [],
		member_singer_ids: category?.member_users?.map(singer => singer.id) ?? [],
		member_role_ids: category?.member_roles?.map(role => role.id) ?? [],
		member_voice_part_ids: category?.member_voice_parts?.map(voicePart => voicePart.id) ?? [],
		moderator_ids: category?.moderators?.map(moderator => moderator.id) ?? [],
	});
	const previewRoute = route('forum.categories.member-preview');

	const submit = event => {
		event.preventDefault();
		const options = {
			onError: validationErrors => {
				setActiveTab(
					validationErrors.title || validationErrors.colour || validationErrors.description
						? 'about'
						: 'members'
				);
			},
		};

		if (category) {
			put(route('forum.categories.update', { forum_category: category.id }), options);
			return;
		}

		post(route('forum.categories.store'), options);
	};

	return (
		<FormWrapper>
			<Form onSubmit={submit} noValidate>
				<nav
					className="mb-6 flex w-full border-b border-gray-200"
					aria-label="Channel form tabs"
					role="tablist"
				>
					{tabs.map(([tab, label]) => (
						<button
							key={tab}
							type="button"
							role="tab"
							id={`channel-form-tab-${tab}`}
							aria-controls={`channel-form-panel-${tab}`}
							className={`flex-1 cursor-pointer border-b-2 px-3 py-3 text-sm font-medium ${
								activeTab === tab
									? 'border-purple-600 text-purple-600'
									: 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'
							}`}
							onClick={() => setActiveTab(tab)}
							aria-selected={activeTab === tab}
						>
							{label}
						</button>
					))}
				</nav>
				<div
					role="tabpanel"
					id="channel-form-panel-about"
					aria-labelledby="channel-form-tab-about"
					className={activeTab === 'about' ? '' : 'hidden'}
				>
					<FormSection title="About" description="Set a name and description for this channel.">
						<div className="sm:col-span-6">
							<Label label="Channel name" forInput="title" />
							<TextInput
								name="title"
								value={data.title}
								updateFn={value => setData('title', value)}
								hasErrors={!!errors.title}
								maxLength={255}
								required={activeTab === 'about'}
							/>
							{errors.title && <Error>{errors.title}</Error>}
						</div>
						<div className="sm:col-span-6">
							<Label label="Colour" forInput="colour" />
							<ColourPicker value={data.colour} updateFn={value => setData('colour', value)} />
							{errors.colour && <Error>{errors.colour}</Error>}
						</div>
						<div className="sm:col-span-6">
							<Label label="Description" forInput="description" />
							<TextareaInput
								name="description"
								value={data.description}
								updateFn={value => setData('description', value)}
								hasErrors={!!errors.description}
								rows={3}
								otherProps={{ maxLength: 1000 }}
							/>
							{errors.description && <Error>{errors.description}</Error>}
						</div>
					</FormSection>
				</div>
				<div
					role="tabpanel"
					id="channel-form-panel-members"
					aria-labelledby="channel-form-tab-members"
					className={activeTab === 'members' ? '' : 'hidden'}
				>
					{ensembles.length > 1 && (
						<fieldset className="bg-purple-100 border border-purple-700 p-4 rounded sm:col-span-6">
							<legend className="text-base font-medium text-purple-600 contents">Ensemble Filter</legend>
							<Help>
								<div className="text-purple-700">
									Optional: If selected, only active members in these ensembles who also match the
									targeting criteria can access this channel. With no ensembles selected, there is no
									ensemble restriction.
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
										Choose specific singers, roles, and voice parts who can access this channel.
										Matching selections are combined; if none are selected, all active members are
										eligible.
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
										<Error>
											{errors.member_voice_part_ids || errors['member_voice_part_ids.0']}
										</Error>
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
				<FormFooter>
					<ButtonLink href={route('forum.categories.index')}>Cancel</ButtonLink>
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

export default CategoryForm;
