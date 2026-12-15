import React, { useEffect, useState } from 'react';
import { useForm } from '@inertiajs/react';
import { useMediaQuery } from 'react-responsive';
import Filters from '../../components/Filters/Filters';
import FilterDialog from '../../components/Filters/FilterDialog';
import FilterDrawer from '../../components/Filters/FilterDrawer';
import TableControls from '../../components/Table/TableControls';
import SingerSelect from '../../components/inputs/SingerSelect';
import Icon from '../../components/Icon';
import useFilterPane from '../../hooks/useFilterPane';
import useRoute from '../../hooks/useRoute';
import { getDefaultFilterData } from '../../components/Filters/utils';

const ForumFilters = ({
	activeTab = 'latest',
	category = null,
	filter = 'all',
	search = '',
	author = '',
	selectedAuthor = null,
	sort = 'created_at',
	sortDir = 'desc',
	children,
}) => {
	const [showFilters, setShowFilters] = useFilterPane();
	const isDesktop = useMediaQuery({ query: '(min-width: 1024px)' });
	const { route } = useRoute();
	const [selectedAuthorOption, setSelectedAuthorOption] = useState(selectedAuthor);

	useEffect(() => {
		setSelectedAuthorOption(selectedAuthor);
	}, [selectedAuthor]);

	const renderAuthorSelect = ({ value, onChange, surface }) => {
		const selectedValue =
			selectedAuthorOption && String(selectedAuthorOption.value) === String(value) ? selectedAuthorOption : null;

		return (
			<SingerSelect
				ariaLabel="Author"
				noOptionsMessage={({ inputValue }) => (inputValue ? 'No options' : 'Start typing...')}
				className={surface === 'drawer' ? 'mt-1 mb-3 w-full min-w-0 max-w-full' : 'w-auto shrink-0'}
				isClearable
				value={selectedValue}
				prefixLabel={surface === 'toolbar' ? 'Author:' : undefined}
				toolbarPill={surface === 'toolbar'}
				updateFn={onChange}
				onOptionChange={setSelectedAuthorOption}
			/>
		);
	};

	const filters = [
		{
			name: 'search',
			label: 'title or description',
			type: 'text',
			defaultValue: '',
		},
		{
			name: 'view',
			label: 'View',
			type: 'choice',
			toolbarMode: 'segmented',
			options: [
				{ id: 'latest', name: 'Latest' },
				{ id: 'following', name: 'Subscribed' },
				{ id: 'channels', name: 'By Channel' },
			],
			defaultValue: activeTab,
			toolbarAlwaysVisible: true,
			allowEmpty: false,
			onChange: (value, form) => form.setData('view', value || activeTab),
		},
		{
			name: 'read_status',
			label: 'Read status',
			type: 'choice',
			options: [
				{ id: 'all', name: 'Read & Unread', icon: 'comments' },
				{ id: 'unread', name: 'Unread', icon: 'envelope' },
			],
			renderOption: option => (
				<span className="inline-flex items-center gap-2">
					<Icon icon={option.icon} className="text-gray-500" />
					{option.name}
				</span>
			),
			defaultValue: 'all',
			toolbarAlwaysVisible: true,
			hideToolbarLabel: true,
			allowEmpty: false,
			onChange: (value, form) => form.setData('read_status', value || 'all'),
		},
		{
			name: 'author',
			label: 'Author',
			type: 'choice',
			defaultValue: '',
			toolbarMode: 'select',
			toolbarAlwaysVisible: true,
			showActions: true,
			showDefaultMarker: true,
			renderField: params => renderAuthorSelect({ ...params, surface: 'drawer' }),
			renderToolbarField: params => renderAuthorSelect({ ...params, surface: 'toolbar' }),
		},
	];
	const form = useForm({
		view: activeTab,
		read_status: filter === 'unread' ? 'unread' : 'all',
		search,
		author: author ?? '',
		sort,
		sortDir,
	});
	form.transform(data => ({
		...(data.view !== 'latest' ? { view: data.view } : {}),
		...(data.read_status === 'unread' ? { filter: 'unread' } : {}),
		...(data.search ? { search: data.search } : {}),
		...(data.author ? { author: data.author } : {}),
		...(data.sort !== 'created_at' ? { sort: data.sort } : {}),
		...(data.sortDir !== 'desc' ? { sortDir: data.sortDir } : {}),
	}));

	const submit = (event, options = {}) => {
		event?.preventDefault();

		const url =
			category && form.data.view === 'latest'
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
					sorts={[
						{ id: 'created_at', name: 'Date created' },
						{ id: 'activity', name: 'Activity' },
					]}
					form={filterForm}
					filterLabel="threads"
					onToggleFilters={() => setShowFilters(previousValue => !previousValue)}
				/>
			</div>
			{typeof children === 'function' ? children(filterForm) : children}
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
