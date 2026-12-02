import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import TenantLayout from '../../../Layouts/TenantLayout';
import AppHead from '../../../components/AppHead';
import useRoute from '../../../hooks/useRoute';
import CategoryForm from '../CategoryForm';
import ForumPageLayout from '../ForumPageLayout';
import ChannelsTable from './ChannelsTable';
import ChannelsTableMobile from './ChannelsTableMobile';

const Index = ({ categories, ensembles, canManageCategories, setSidebarOpen }) => {
	const { route } = useRoute();
	const [activeForm, setActiveForm] = useState(null);
	const formCategory = activeForm === 'new' ? null : activeForm;
	const actions =
		canManageCategories && !activeForm
			? [{ label: 'Add channel', icon: 'plus', onClick: () => setActiveForm('new') }]
			: [];

	const deleteCategory = category => {
		if (window.confirm(`Delete the "# ${category.title}" channel?`)) {
			router.delete(route('forum.categories.destroy', { forum_category: category.id }), {
				preserveScroll: true,
			});
		}
	};

	return (
		<>
			<AppHead title="Channels" />
			<ForumPageLayout
				title="Channels"
				description="Manage discussion channels and their member access."
				breadcrumbs={[{ name: 'Channels', url: route('forum.channels.index') }]}
				actions={actions}
				flushContent
				showFilters={false}
				setSidebarOpen={setSidebarOpen}
			>
				<div className="space-y-5">
					{activeForm && (
						<CategoryForm
							key={formCategory?.id ?? 'new'}
							category={formCategory}
							ensembles={ensembles}
							onCancel={() => setActiveForm(null)}
						/>
					)}

					<div className="hidden flex-col lg:flex">
						<ChannelsTable
							categories={categories}
							canManageCategories={canManageCategories}
							showEditCategory={setActiveForm}
							showDeleteCategory={deleteCategory}
						/>
					</div>
					<div className="block bg-white shadow lg:hidden">
						<ChannelsTableMobile
							categories={categories}
							canManageCategories={canManageCategories}
							showEditCategory={setActiveForm}
							showDeleteCategory={deleteCategory}
						/>
					</div>
				</div>
			</ForumPageLayout>
		</>
	);
};

Index.layout = page => <TenantLayout children={page} />;

export default Index;
