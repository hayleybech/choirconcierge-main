import React, { useState } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import SingerStatus from '../../SingerStatus';
import Badge from '../../components/Badge';
import FormSection from '../../components/FormSection';
import FormFooter from '../../components/FormFooter';
import Form from '../../components/Form';
import FormWrapper from '../../components/FormWrapper';
import TargetingPreview from '../../components/TargetingPreview';
import Button from '../../components/inputs/ButtonV2';
import ButtonLink from '../../components/inputs/ButtonLinkV2';
import CheckboxGroup from '../../components/inputs/CheckboxGroup';
import EmailSlugInput from '../../components/inputs/EmailSlugInput';
import Error from '../../components/inputs/Error';
import Help from '../../components/inputs/Help';
import Label from '../../components/inputs/Label';
import RadioGroup from '../../components/inputs/RadioGroup';
import SingerSelect from '../../components/inputs/SingerSelect';
import SingerStatusTag from '../../components/SingerStatusTag';
import TextInput from '../../components/inputs/TextInput';
import VoicePartTag from '../../components/VoicePartTag';
import useRoute from '../../hooks/useRoute';

const MailingListForm = ({ list, roles = [], voiceParts = [], singerStatuses = [], ensembles = [] }) => {
	const { props: pageProps } = usePage();
	const { route } = useRoute();
	const requestedTab = new URLSearchParams(window.location.search).get('tab');
	const [activeTab, setActiveTab] = useState(() =>
		['details', 'recipients', 'senders'].includes(requestedTab) ? requestedTab : 'details'
	);
	const tabs = [
		['details', 'Details'],
		['recipients', 'Recipients'],
		['senders', 'Senders'],
	];
	const { data, setData, post, put, processing, errors } = useForm({
		title: list?.title ?? '',
		slug: list?.slug ?? '',
		list_type: list?.list_type ?? null,
		recipient_users: list?.recipient_users?.map(user => user.id) ?? [],
		recipient_roles: list?.recipient_roles?.map(role => role.id) ?? [],
		recipient_voice_parts: list?.recipient_voice_parts?.map(part => part.id) ?? [],
		recipient_singer_statuses: list?.recipient_singer_statuses?.map(status => status.memberable_id) ?? [],
		recipient_ensembles: list?.recipient_ensembles?.map(ensemble => ensemble.id) ?? [],
		sender_users: list?.sender_users?.map(user => user.id) ?? [],
		sender_roles: list?.sender_roles?.map(role => role.id) ?? [],
		sender_voice_parts: list?.sender_voice_parts?.map(part => part.id) ?? [],
		sender_singer_statuses: list?.sender_singer_statuses?.map(status => status.sender_id) ?? [],
		sender_ensembles: list?.sender_ensembles?.map(ensemble => ensemble.id) ?? [],
	});
	const previewUrl = route('member-targeting.preview');

	function submit(event) {
		event.preventDefault();
		const options = {
			onError: validationErrors => {
				if (['title', 'slug', 'list_type'].some(field => validationErrors[field])) {
					setActiveTab('details');
					return;
				}

				setActiveTab(
					Object.keys(validationErrors).some(field => field.startsWith('sender_')) ? 'senders' : 'recipients'
				);
			},
		};

		if (list) {
			put(route('groups.update', { group: list }), options);
			return;
		}

		post(route('groups.store'), options);
	}

	/**
	 * Converts a title to its matching slug
	 * See https://stackoverflow.com/questions/1053902/how-to-convert-a-title-to-a-url-slug-in-jquery
	 */
	function toSlug(title) {
		return title
			.toLowerCase()
			.replace(/[^\w ]+/g, '')
			.replace(/ +/g, '-');
	}

	const listTypes = [
		{
			id: 'public',
			name: 'Public',
			icon: 'envelope-open-text',
			description: (
				<>
					<strong>Best for: </strong> General Enquiries.
					<br />
					<strong>Example: </strong> Director
					<br />
					The general public can send to this address, and all recipients can respond.
				</>
			),
			disabled: false,
		},
		{
			id: 'chat',
			name: 'Chat',
			icon: 'comments',
			description: (
				<>
					<strong>Best for: </strong> Internal communication for teams/groups.
					<br />
					<strong>Example: </strong> Music Team
					<br />
					Recipients are able to reply to all other recipients, and can compose new emails to the group.
				</>
			),
			disabled: false,
		},
		{
			id: 'distribution',
			name: 'Mailout',
			icon: 'paper-plane',
			description: (
				<>
					<strong>Best for: </strong>Notifications, newsletters, reminders, etc.
					<br />
					<strong>Example: </strong> Active Members
					<br />
					Recipients can see the emails and can reply to the sender, but cannot "reply-all".
				</>
			),
			disabled: false,
		},
	];

	return (
		<FormWrapper>
			<Form onSubmit={submit} noValidate>
				<nav
					className="mb-6 flex w-full border-b border-gray-200"
					aria-label="Mailing list form tabs"
					role="tablist"
				>
					{tabs.map(([tab, label]) => (
						<button
							key={tab}
							type="button"
							role="tab"
							id={`mailing-list-form-tab-${tab}`}
							aria-controls={`mailing-list-form-panel-${tab}`}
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
					id="mailing-list-form-panel-details"
					aria-labelledby="mailing-list-form-tab-details"
					className={activeTab === 'details' ? '' : 'hidden'}
				>
					<FormSection title="Mailing List Details" description="Start setting up your mailing list.">
						<div className="sm:col-span-6">
							<Label label="Title" forInput="title" />
							<TextInput
								name="title"
								value={data.title}
								updateFn={value => setData({ ...data, title: value, slug: toSlug(value) })}
								hasErrors={!!errors.title}
								required={activeTab === 'details'}
							/>
							{errors.title && <Error>{errors.title}</Error>}
						</div>

						<div className="sm:col-span-6">
							<Label label="Address" forInput="slug" />
							<EmailSlugInput
								name="slug"
								value={data.slug}
								host={pageProps.tenant.host}
								updateFn={value => setData('slug', value)}
								hasErrors={!!errors.slug}
							/>
							{errors.slug && <Error>{errors.slug}</Error>}
						</div>

						<div className="sm:col-span-6">
							<RadioGroup
								label={<Label label="List Type" />}
								options={listTypes}
								selected={data.list_type}
								setSelected={value => setData('list_type', value)}
								vertical
							/>
							{errors.list_type && <Error>{errors.list_type}</Error>}
						</div>
					</FormSection>
				</div>

				<div
					role="tabpanel"
					id="mailing-list-form-panel-recipients"
					aria-labelledby="mailing-list-form-tab-recipients"
					className={activeTab === 'recipients' ? '' : 'hidden'}
				>
					<FormSection
							title="Recipients"
							description="Decide who can receive emails from this address. For chat lists, these people can also send."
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
										targeting criteria can receive emails. With no ensembles selected, there is no
										ensemble restriction.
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
									options={voiceParts.map(part => ({
										id: part.id,
										name: part.title,
										colour: part.colour,
									}))}
									value={data.recipient_voice_parts}
									updateFn={value => setData('recipient_voice_parts', value)}
									renderOption={voicePart => (
										<VoicePartTag title={voicePart.name} colour={voicePart.colour} />
									)}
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
									<Error>
										{errors.recipient_singer_statuses || errors['recipient_singer_statuses.0']}
									</Error>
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
				</div>

				<div
					role="tabpanel"
					id="mailing-list-form-panel-senders"
					aria-labelledby="mailing-list-form-tab-senders"
					className={activeTab === 'senders' ? '' : 'hidden'}
				>
					{data.list_type === 'distribution' ? (
						<FormSection
							title="Senders"
							description="Add people who can send emails to this address."
							gridClassName="gap-y-8 sm:gap-y-8 lg:grid-cols-7"
						>
							{ensembles.length > 1 && (
								<fieldset className="bg-purple-100 border border-purple-700 p-4 rounded sm:col-span-6">
									<legend className="text-base font-medium text-purple-600 contents">
										Ensemble Filter
									</legend>
									<Help>
										<div className="text-purple-700">
											Optional: If selected, only active members in these ensembles who also match
											the targeting criteria can send emails. With no ensembles selected, there is
											no ensemble restriction.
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
										options={voiceParts.map(part => ({
											id: part.id,
											name: part.title,
											colour: part.colour,
										}))}
										value={data.sender_voice_parts}
										updateFn={value => setData('sender_voice_parts', value)}
										renderOption={voicePart => (
											<VoicePartTag title={voicePart.name} colour={voicePart.colour} />
										)}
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
										<Error>
											{errors.sender_singer_statuses || errors['sender_singer_statuses.0']}
										</Error>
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
					) : (
						<FormSection
							title="Senders"
							description="Only Mailout lists have separately configured senders."
						>
							<p className="sm:col-span-6 text-sm text-gray-500">
								Public and Chat list sender permissions are determined by the list type; Chat recipients
								can also send.
							</p>
						</FormSection>
					)}
				</div>

				<FormFooter>
					<ButtonLink href={list ? route('groups.show', { group: list }) : route('groups.index')}>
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

export default MailingListForm;
