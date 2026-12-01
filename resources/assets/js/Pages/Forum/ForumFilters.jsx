import React from 'react';
import { useForm } from '@inertiajs/react';
import { useMediaQuery } from 'react-responsive';
import Filters from '../../components/Filters/Filters';
import FilterDialog from '../../components/Filters/FilterDialog';
import FilterDrawer from '../../components/Filters/FilterDrawer';
import TableControls from '../../components/Table/TableControls';
import useFilterPane from '../../hooks/useFilterPane';
import useRoute from '../../hooks/useRoute';
import { getDefaultFilterData } from '../../components/Filters/utils';

const ForumFilters = ({ activeTab = 'latest', category = null, filter = 'all' }) => {
	const [showFilters, setShowFilters] = useFilterPane();
	const isDesktop = useMediaQuery({ query: '(min-width: 1024px)' });
	const { route } = useRoute();
	const filters = [
		{
			name: 'view',
			label: 'View',
			type: 'choice',
			options: [
				{ id: 'latest', name: 'Latest threads' },
				{ id: 'following', name: 'Followed threads' },
				{ id: 'categories', name: 'Channels' },
			],
			defaultValue: activeTab,
			toolbarAlwaysVisible: true,
			allowEmpty: false,
			onChange: (value, form) => form.setData('view', value || activeTab),
		},
		...(activeTab === 'categories'
			? []
			: [
					{
						name: 'read_status',
						label: 'Read status',
						type: 'choice',
						options: [
							{ id: 'all', name: 'All threads' },
							{ id: 'unread', name: 'Unread' },
						],
						defaultValue: 'all',
						toolbarAlwaysVisible: true,
						allowEmpty: false,
						onChange: (value, form) => form.setData('read_status', value || 'all'),
					},
			  ]),
	];
	const form = useForm({
		view: activeTab,
		read_status: filter === 'unread' ? 'unread' : 'all',
	});
	form.transform(data =>
		data.view !== 'categories' && data.read_status === 'unread' ? { filter: 'unread' } : {}
	);

	const submit = (event, options = {}) => {
		event?.preventDefault();

		const url =
			form.data.view === 'following'
				? route('forum.following.index')
				: form.data.view === 'categories'
				? route('forum.categories.index')
				: category
				? route('forum.categories.topics.index', { forum_category: category.id })
				: route('forum.topics.index');

		form.get(url, options);
	};
	const filterForm = {
		...form,
		defaultFilterData: getDefaultFilterData(filters),
		submit,
	};

	return (
		<>
			<div className="sticky top-11.75 z-30 shrink-0 bg-white lg:static lg:z-auto">
				<TableControls
					filters={filters}
					form={filterForm}
					filterLabel="threads"
					onToggleFilters={() => setShowFilters(previousValue => !previousValue)}
				/>
			</div>
			{!isDesktop && (
				<FilterDialog isOpen={showFilters} setIsOpen={setShowFilters}>
					<FilterDrawer closeFn={() => setShowFilters(false)}>
						<Filters routeName="forum.topics.index" filters={filters} form={filterForm} />
					</FilterDrawer>
				</FilterDialog>
			)}
		</>
	);
};

export default ForumFilters;
