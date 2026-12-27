import React, { useState } from 'react';
import { useForm } from '@inertiajs/react';
import FormFooter from '../../components/FormFooter';
import Form from '../../components/Form';
import FormWrapper from '../../components/FormWrapper';
import FormTabs, { FormTabPanel } from '../../components/FormTabs';
import Button from '../../components/inputs/ButtonV2';
import ButtonLink from '../../components/inputs/ButtonLinkV2';
import useRoute from '../../hooks/useRoute';
import MailingListFormDetails from './MailingListFormDetails';
import MailingListFormRecipients from './MailingListFormRecipients';
import MailingListFormSenders from './MailingListFormSenders';

const MailingListForm = ({ list, roles = [], voiceParts = [], singerStatuses = [], ensembles = [] }) => {
	const { route } = useRoute();
	const requestedTab = new URLSearchParams(window.location.search).get('tab');
	const [activeTab, setActiveTab] = useState(() =>
		['details', 'recipients', 'senders'].includes(requestedTab) ? requestedTab : 'details'
	);
	const tabs = [
		{ id: 'details', label: 'Details' },
		{ id: 'recipients', label: 'Recipients' },
		{ id: 'senders', label: 'Senders' },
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

	return (
		<FormWrapper>
			<Form onSubmit={submit}>
				<FormTabs tabs={tabs} activeTab={activeTab} setActiveTab={setActiveTab}>
					<FormTabPanel>
						<MailingListFormDetails data={data} setData={setData} errors={errors} activeTab={activeTab} />
					</FormTabPanel>
					<FormTabPanel>
						<MailingListFormRecipients
							data={data}
							setData={setData}
							errors={errors}
							list={list}
							roles={roles}
							voiceParts={voiceParts}
							singerStatuses={singerStatuses}
							ensembles={ensembles}
						/>
					</FormTabPanel>
					<FormTabPanel>
						<MailingListFormSenders
							data={data}
							setData={setData}
							errors={errors}
							list={list}
							roles={roles}
							voiceParts={voiceParts}
							singerStatuses={singerStatuses}
							ensembles={ensembles}
						/>
					</FormTabPanel>
				</FormTabs>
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

export default MailingListForm;
