import React, { useState } from 'react';
import { useForm } from '@inertiajs/react';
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

const Create = ({ ensembles = [], roles = [], voiceParts = [], setSidebarOpen }) => {
	const { route } = useRoute();
	const [activeTab, setActiveTab] = useState('details');
	const tabs = [
		{ id: 'details', label: 'Details' },
		{ id: 'targeting', label: 'Member Targeting' },
	];
	const { data, setData, post, processing, errors, transform } = useForm({
		title: '',
		description: '',
		can_vote_multiple: false,
		is_anonymous: false,
		close_at: null,
		options: ['', ''],
		ensemble_ids: [],
		member_singer_ids: [],
		member_role_ids: [],
		member_voice_part_ids: [],
	});

	transform(formData => ({
		...formData,
		close_at: formData.close_at ? formData.close_at.toFormat('yyyy-MM-dd HH:mm:ss') : null,
	}));

	const submit = event => {
		event.preventDefault();
		post(route('polls.store'), {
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
		{ name: 'Create Poll', url: route('polls.create') },
	];

	return (
		<>
			<AppHead title="Create Poll" />
			<PageTopBar setSidebarOpen={setSidebarOpen}>
				<PageTopNavigation breadcrumbs={breadcrumbs}></PageTopNavigation>
			</PageTopBar>
			<PageHeader>
				<PageHeaderContent>
					<PageHeaderBreadcrumbs breadcrumbs={breadcrumbs} />
					<PageHeaderTitleRow>
						<PageHeaderTitle>
							<Icon icon="poll" type="solid" className="mr-2" />
							Create Poll
						</PageHeaderTitle>
					</PageHeaderTitleRow>
				</PageHeaderContent>
			</PageHeader>

			<FormWrapper>
				<Form onSubmit={submit}>
					<FormTabs tabs={tabs} activeTab={activeTab} setActiveTab={setActiveTab}>
						<FormTabPanel>
							<PollFormDetails data={data} setData={setData} errors={errors} />
						</FormTabPanel>
						<FormTabPanel>
							<PollFormTargeting
								data={data}
								setData={setData}
								errors={errors}
								ensembles={ensembles}
								roles={roles}
								voiceParts={voiceParts}
							/>
						</FormTabPanel>
					</FormTabs>
					<FormFooter>
						<Button href={route('polls.index')}>Cancel</Button>
						<Button type="submit" intent="primary" weight="solid" className="ml-3" disabled={processing}>
							Create
						</Button>
					</FormFooter>
				</Form>
			</FormWrapper>
		</>
	);
};

Create.layout = page => <TenantLayout children={page} />;

export default Create;
