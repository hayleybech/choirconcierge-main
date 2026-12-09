import React from 'react';
import TenantLayout from '../../../Layouts/TenantLayout';
import {
	PageHeader,
	PageHeaderBreadcrumbs,
	PageHeaderContent,
	PageHeaderTitle,
	PageHeaderTitleRow,
} from '../../../components/PageHeader/PageHeader';
import PageTopBar, { PageTopNavigation } from '../../../components/PageTopBar';
import AppHead from '../../../components/AppHead';
import Icon from '../../../components/Icon';
import useRoute from '../../../hooks/useRoute';
import TopicForm from './TopicForm';

const Edit = ({ category, topic, mentionableSingers = [], setSidebarOpen }) => {
	const { route } = useRoute();
	const breadcrumbs = [
		{ name: 'Discussions', url: route('forum.topics.index') },
		{
			name: `# ${category.title}`,
			url: route('forum.categories.topics.index', { forum_category: category.id }),
		},
		{ name: topic.title, url: route('forum.topics.show', { forum_topic: topic.id }) },
		{ name: 'Edit thread', url: route('forum.topics.edit', { forum_topic: topic.id }) },
	];

	return (
		<>
			<AppHead title={`Edit - ${topic.title}`} />
			<PageTopBar setSidebarOpen={setSidebarOpen}>
				<PageTopNavigation title="Discussions" breadcrumbs={breadcrumbs} />
			</PageTopBar>
			<PageHeader>
				<PageHeaderContent>
					<PageHeaderBreadcrumbs breadcrumbs={breadcrumbs} />
					<PageHeaderTitleRow>
						<PageHeaderTitle>
							<Icon icon="comments" type="solid" className="mr-2 text-purple-700" />
							Edit thread
						</PageHeaderTitle>
					</PageHeaderTitleRow>
				</PageHeaderContent>
			</PageHeader>
			<TopicForm
				topicCategories={[]}
				category={category}
				topic={topic}
				mentionableSingers={mentionableSingers}
			/>
		</>
	);
};

Edit.layout = page => <TenantLayout children={page} />;

export default Edit;
