import React from 'react';
import {
	PageHeader,
	PageHeaderActions,
	PageHeaderBreadcrumbs,
	PageHeaderContent,
	PageHeaderLink,
	PageHeaderLinks,
	PageHeaderTitleRow,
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
	titleIcon = 'comments',
	description,
	breadcrumbs = [],
	activeTab = 'latest',
	filter = 'all',
	search = '',
	author = '',
	selectedAuthor = null,
	sort = 'created_at',
	sortDir = 'desc',
	headerLinks = [],
	category = null,
	flushContent = false,
	actions = [],
	showFilters = true,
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
					<PageHeaderTitleRow>
						<PageHeaderTitle>
							{titleIcon && <Icon icon={titleIcon} type="solid" className="mr-2 text-purple-700" />}
							{title}
						</PageHeaderTitle>
						{headerLinks.length > 0 && (
							<PageHeaderLinks>
								{headerLinks.map(({ label, ...link }) => (
									<PageHeaderLink key={label} {...link}>
										{label}
									</PageHeaderLink>
								))}
							</PageHeaderLinks>
						)}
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
					</PageHeaderTitleRow>
					{description && <p className="text-sm text-gray-500">{description}</p>}
				</PageHeaderContent>
			</PageHeader>

			{showFilters ? (
				<ForumFilters
					activeTab={activeTab}
					category={category}
					filter={filter}
					search={search}
					author={author}
					selectedAuthor={selectedAuthor}
					sort={sort}
					sortDir={sortDir}
				>
					{form => (
						<div
							className={`min-h-0 flex-1 bg-gray-100 ${flushContent ? '' : 'px-4 py-6 sm:px-6 md:px-8'}`}
						>
							<div className={`w-full ${flushContent ? '' : 'mx-auto max-w-screen-2xl'}`}>
								{typeof children === 'function' ? children(form) : children}
							</div>
						</div>
					)}
				</ForumFilters>
			) : (
				<div className={`min-h-0 flex-1 bg-gray-100 ${flushContent ? '' : 'px-4 py-6 sm:px-6 md:px-8'}`}>
					<div className={`w-full ${flushContent ? '' : 'mx-auto max-w-screen-2xl'}`}>
						{typeof children === 'function' ? children(null) : children}
					</div>
				</div>
			)}
		</>
	);
};

export default ForumPageLayout;
