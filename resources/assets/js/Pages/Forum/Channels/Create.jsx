import React from 'react';
import TenantLayout from '../../../Layouts/TenantLayout';
import {
	PageHeader,
	PageHeaderBreadcrumbs,
	PageHeaderContent,
	PageHeaderTitleRow,
	PageHeaderTitle,
} from '../../../components/PageHeader/PageHeader';
import PageTopBar, { PageTopNavigation } from '../../../components/PageTopBar';
import AppHead from '../../../components/AppHead';
import Icon from '../../../components/Icon';
import useRoute from '../../../hooks/useRoute';
import CategoryForm from '../CategoryForm';

const Create = ({ ensembles, roles, voiceParts, setSidebarOpen }) => {
	const { route } = useRoute();
	const breadcrumbs = [
		{ name: 'Channels', url: route('forum.categories.index') },
		{ name: 'Create Channel', url: route('forum.categories.create') },
	];

	return (
		<>
			<AppHead title="Create Channel" />
			<PageTopBar setSidebarOpen={setSidebarOpen}>
				<PageTopNavigation breadcrumbs={breadcrumbs} />
			</PageTopBar>
			<PageHeader>
				<PageHeaderContent>
					<PageHeaderBreadcrumbs breadcrumbs={breadcrumbs} />
					<PageHeaderTitleRow>
						<PageHeaderTitle>
							<Icon icon="comments" type="solid" className="mr-2" />
							Create Channel
						</PageHeaderTitle>
					</PageHeaderTitleRow>
				</PageHeaderContent>
			</PageHeader>
			<CategoryForm ensembles={ensembles} roles={roles} voiceParts={voiceParts} />
		</>
	);
};

Create.layout = page => <TenantLayout children={page} />;

export default Create;
