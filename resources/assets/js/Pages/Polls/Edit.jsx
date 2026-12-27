import React, { useState } from 'react';
import { useForm } from '@inertiajs/react';
import { DateTime } from 'luxon';
import TenantLayout from '../../Layouts/TenantLayout';
import AppHead from '../../components/AppHead';
import {
	PageHeader,
	PageHeaderBreadcrumbs,
	PageHeaderContent,
	PageHeaderTitleRow,
	PageHeaderTitle,
} from '../../components/PageHeader/PageHeader';
import PageTopBar, { PageTopNavigation } from '../../components/PageTopBar';
import useRoute from '../../hooks/useRoute';
import Icon from '../../components/Icon';
import Button from '../../components/inputs/ButtonV2';
import Form from '../../components/Form';
import FormFooter from '../../components/FormFooter';
import FormTabs, { FormTabPanel } from '../../components/FormTabs';
import FormWrapper from '../../components/FormWrapper';
import PollFormDetails from './PollFormDetails';
import PollFormTargeting from './PollFormTargeting';

const Edit = ({ poll, ensembles = [], roles = [], voiceParts = [], setSidebarOpen }) => {
	const { route } = useRoute();
	const [activeTab, setActiveTab] = useState('details');
	const tabs = [
		{ id: 'details', label: 'Details' },
		{ id: 'targeting', label: 'Member Targeting' },
	];
	const { data, setData, post, processing, errors, transform } = useForm({
		title: poll.title || '',
		description: poll.description || '',
		can_vote_multiple: !!poll.can_vote_multiple,
		close_at: poll.close_at ? DateTime.fromISO(poll.close_at) : null,
		options: (poll.options || []).map(option => option.label),
		option_ids: (poll.options || []).map(option => option.id),
		ensemble_ids: (poll.ensembles || []).map(ensemble => ensemble.id),
		member_singer_ids: poll.member_singer_ids ?? poll.member_users?.map(singer => singer.id) ?? [],
		member_role_ids: poll.member_role_ids ?? poll.member_roles?.map(role => role.id) ?? [],
		member_voice_part_ids:
			poll.member_voice_part_ids ?? poll.member_voice_parts?.map(voicePart => voicePart.id) ?? [],
	});

	transform(formData => ({
		...formData,
		close_at: formData.close_at ? formData.close_at.toFormat('yyyy-MM-dd HH:mm:ss') : null,
		_method: 'PUT',
	}));

	const submit = event => {
		event.preventDefault();
		post(route('polls.update', { poll: poll.id }), {
			onError: validationErrors =>
				setActiveTab(
					Object.keys(validationErrors).some(
						field => field.startsWith('ensemble_ids') || field.startsWith('member_')
					)
						? 'targeting'
						: 'details'
				),
		});
	};

	const breadcrumbs = [
		{ name: 'Polls', url: route('polls.index') },
		{ name: poll.title, url: route('polls.show', { poll: poll.id }) },
		{ name: 'Edit Poll', url: route('polls.edit', { poll: poll.id }) },
	];

	return (
		<>
			<AppHead title={`Edit ${poll.title}`} />
			<PageTopBar setSidebarOpen={setSidebarOpen}>
				<PageTopNavigation breadcrumbs={breadcrumbs}></PageTopNavigation>
			</PageTopBar>
			<PageHeader>
				<PageHeaderContent>
					<PageHeaderBreadcrumbs breadcrumbs={breadcrumbs} />
					<PageHeaderTitleRow>
						<PageHeaderTitle>
							<Icon icon="poll" type="solid" className="mr-2" />
							Edit Poll
						</PageHeaderTitle>
					</PageHeaderTitleRow>
				</PageHeaderContent>
			</PageHeader>

			<FormWrapper>
				<Form onSubmit={submit}>
					<FormTabs tabs={tabs} activeTab={activeTab} setActiveTab={setActiveTab}>
						<FormTabPanel>
							<PollFormDetails data={data} setData={setData} errors={errors} poll={poll} />
						</FormTabPanel>
						<FormTabPanel>
							<PollFormTargeting
								data={data}
								setData={setData}
								errors={errors}
								poll={poll}
								ensembles={ensembles}
								roles={roles}
								voiceParts={voiceParts}
							/>
						</FormTabPanel>
					</FormTabs>
					<FormFooter>
						<Button href={route('polls.index')}>Cancel</Button>
						<Button type="submit" intent="primary" weight="solid" className="ml-3" disabled={processing}>
							Save
						</Button>
					</FormFooter>
				</Form>
			</FormWrapper>
		</>
	);
};

Edit.layout = page => <TenantLayout children={page} />;

export default Edit;
