import React, { useState } from 'react';
import TenantLayout from '../../../Layouts/TenantLayout';
import AppHead from '../../../components/AppHead';
import useRoute from '../../../hooks/useRoute';
import ForumPageLayout from '../ForumPageLayout';
import DeleteChannelDialog from '../DeleteChannelDialog';
import ChannelsTable from './ChannelsTable';
import ChannelsTableMobile from './ChannelsTableMobile';

const Index = ({ categories, canManageCategories, showEnsemblesColumn, setSidebarOpen }) => {
	const { route } = useRoute();
	const [deletingCategory, setDeletingCategory] = useState(null);
	const actions = canManageCategories
		? [{ label: 'Add channel', icon: 'plus', url: route('forum.categories.create') }]
		: [];

	const deleteCategory = category => setDeletingCategory(category);

	return (
		<>
			<AppHead title="Channels" />
			<ForumPageLayout
				titleIcon="hashtag"
				title="Channels"
				description="Manage discussion channels and their member access."
				breadcrumbs={[{ name: 'Channels', url: route('forum.categories.index') }]}
				actions={actions}
				flushContent
				showFilters={false}
				setSidebarOpen={setSidebarOpen}
			>
				<div>
					<div className="hidden flex-col lg:flex">
						<ChannelsTable
							categories={categories}
							canManageCategories={canManageCategories}
							showEnsemblesColumn={showEnsemblesColumn}
							showDeleteCategory={deleteCategory}
						/>
					</div>
					<div className="block bg-white shadow lg:hidden">
						<ChannelsTableMobile
							categories={categories}
							canManageCategories={canManageCategories}
							showEnsemblesColumn={showEnsemblesColumn}
							showDeleteCategory={deleteCategory}
						/>
					</div>
				</div>
			</ForumPageLayout>
			{deletingCategory && <DeleteChannelDialog category={deletingCategory} setCategory={setDeletingCategory} />}
		</>
	);
};

Index.layout = page => <TenantLayout children={page} />;

export default Index;
