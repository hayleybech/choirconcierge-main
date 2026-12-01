import React from 'react';
import {
	PageHeader,
	PageHeaderActions,
	PageHeaderBreadcrumbs,
	PageHeaderContent,
	PageHeaderTitle,
} from '../../components/PageHeader/PageHeader';
import PageTopBar, { PageActionsMenu, PageTopNavigation } from '../../components/PageTopBar';
import ActionMenuItem from '../../components/ActionMenu/ActionMenuItem';
import Button from '../../components/inputs/ButtonV2';
import Icon from '../../components/Icon';
import useRoute from '../../hooks/useRoute';
import ForumFilters from './ForumFilters';

const ForumPageLayout = ({
	title,
	description,
	breadcrumbs = [],
	activeTab = 'latest',
	filter = 'all',
	category = null,
	actions = [],
	setSidebarOpen,
	children,
}) => {
	const { route } = useRoute();
	const pageBreadcrumbs = [{ name: 'Discussions', url: route('forum.topics.index') }, ...breadcrumbs];

	return (
		<>
			<PageTopBar setSidebarOpen={setSidebarOpen}>
				<PageTopNavigation
					title="Discussions"
					breadcrumbs={breadcrumbs.length > 0 ? pageBreadcrumbs : undefined}
				>
					<PageActionsMenu>
						{actions.map(action => (
							<ActionMenuItem
								key={action.label}
								url={action.url}
								onClick={action.onClick}
								method={action.method}
								intent={action.intent}
							>
								<Icon icon={action.icon} mr />
								{action.label}
							</ActionMenuItem>
						))}
					</PageActionsMenu>
				</PageTopNavigation>
			</PageTopBar>

			<PageHeader>
				<PageHeaderContent>
					{breadcrumbs.length > 0 && <PageHeaderBreadcrumbs breadcrumbs={pageBreadcrumbs} />}
					<PageHeaderTitle>
						<Icon icon="comments" type="solid" className="mr-2 text-purple-700" />
						{title}
					</PageHeaderTitle>
					{description && <p className="text-sm text-gray-500">{description}</p>}
				</PageHeaderContent>
				<PageHeaderActions>
					{actions.map(action => (
						<Button
							key={action.label}
							href={action.url}
							onClick={action.onClick}
							method={action.method}
							intent={action.intent ?? 'primary'}
							weight={action.weight ?? 'solid'}
							disabled={action.disabled}
						>
							<Icon icon={action.icon} />
							{action.label}
						</Button>
					))}
				</PageHeaderActions>
			</PageHeader>

			<ForumFilters activeTab={activeTab} category={category} filter={filter} />

			<div className="min-h-0 flex-1 bg-gray-100 px-4 py-6 sm:px-6 md:px-8">
				<div className="mx-auto w-full max-w-screen-2xl">{children}</div>
			</div>
		</>
	);
};

export default ForumPageLayout;
