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

const Create = ({
	topicCategories,
	category,
	mentionableSingers = [],
	mentionableSingersByCategory = {},
	setSidebarOpen,
}) => {
	const { route } = useRoute();
	const title = category ? 'Start a thread' : 'Create a Thread';
	const breadcrumbs = [
		{ name: 'Discussions', url: route('forum.topics.index') },
		...(category
			? [
					{
						name: `# ${category.title}`,
						url: route('forum.categories.topics.index', { forum_category: category.id }),
					},
			  ]
			: []),
		{
			name: title,
			url: category
				? route('forum.categories.topics.create', { forum_category: category.id })
				: route('forum.topics.create'),
		},
	];

	return (
		<>
			<AppHead title={title} />
			<PageTopBar setSidebarOpen={setSidebarOpen}>
				<PageTopNavigation title="Discussions" breadcrumbs={breadcrumbs} />
			</PageTopBar>
			<PageHeader>
				<PageHeaderContent>
					<PageHeaderBreadcrumbs breadcrumbs={breadcrumbs} />
					<PageHeaderTitleRow>
						<PageHeaderTitle>
							<Icon icon="comments" type="solid" className="mr-2 text-purple-700" />
							{title}
						</PageHeaderTitle>
					</PageHeaderTitleRow>
				</PageHeaderContent>
			</PageHeader>
			<TopicForm
				topicCategories={topicCategories}
				category={category}
				mentionableSingers={mentionableSingers}
				mentionableSingersByCategory={mentionableSingersByCategory}
			/>
		</>
	);
};

Create.layout = page => <TenantLayout children={page} />;

export default Create;
