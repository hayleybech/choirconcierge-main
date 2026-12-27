import React, { useState } from 'react';
import { usePage } from '@inertiajs/react';
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { useMediaQuery } from 'react-responsive';
import Label from '../../components/inputs/Label';
import TextInput from '../../components/inputs/TextInput';
import Error from '../../components/inputs/Error';
import DetailToggle from '../../components/inputs/DetailToggle';
import RiserStackEditor from '../../components/RiserStack/RiserStackEditor';
import RiserStackHoldingArea from '../../components/RiserStack/RiserStackHoldingArea';
import RiserStackSingerDragPreview from '../../components/RiserStack/RiserStackSingerDragPreview';
import IndexContainer from '../../components/IndexContainer';
import Filters from '../../components/Filters/Filters';
import FilterDrawer from '../../components/Filters/FilterDrawer';
import TableControls from '../../components/Table/TableControls';
import useMetricImperialPreference from '../../hooks/useMetricImperialPreference';
import { placeSingerAtRiserSpot, resolveRiserStackDropAction } from './riserStackDragDrop';
import { centerDragPreviewOverCursor, filterHoldingAreaSingers, getDragCollision } from './riserStackFormUtils';
import {
	createSingerEnsembleFilters,
	createSingerRoleFilter,
	createSingerVoicePartFilter,
} from '../../components/SingerFilterDescriptors';

const RiserStackFormLayout = ({ data, setData, errors, singers, voiceParts, ensembles, roles = [] }) => {
	const { user } = usePage().props;
	const isDesktop = useMediaQuery({ query: '(min-width: 1024px)' });
	const pointerSensor = useSensor(PointerSensor, { activationConstraint: { distance: 8 } });
	const keyboardSensor = useSensor(KeyboardSensor);
	const sensors = useSensors(...(isDesktop ? [pointerSensor, keyboardSensor] : []));
	const showImperial = useMetricImperialPreference();
	const [showHeights, setShowHeights] = useState(false);
	const [showSingerFilters, setShowSingerFilters] = useState(false);
	const [selectedSinger, setSelectedSinger] = useState(null);
	const [activeDrag, setActiveDrag] = useState(null);
	const [holdingAreaSingers, setHoldingAreaSingers] = useState(singers);
	const singerFilters = [
		{
			name: 'user.name',
			label: 'Name',
			type: 'text',
			defaultValue: '',
			showActions: true,
			showDefaultMarker: true,
			clearLabel: 'Clear',
			modifiedLabelClassName: 'text-purple-700',
		},
		createSingerVoicePartFilter(voiceParts, { clearLabel: 'None' }),
		...createSingerEnsembleFilters(ensembles, { clearLabel: 'None' }),
		createSingerRoleFilter(roles, { clearLabel: 'None' }),
	];
	const singerSorts = [
		{ id: 'full-name', name: 'First Name', default: true },
		{ id: 'last-name-first', name: 'Last Name' },
		{ id: 'height', name: 'Height' },
	];
	const [singerFilterData, setSingerFilterData] = useState({
		'user.name': '',
		'enrolments.voice_part_id': [],
		'enrolments.ensemble_id': [],
		'roles.id': [],
		'sort': 'full-name',
		'sortDir': 'asc',
	});
	const singerFilterForm = {
		data: singerFilterData,
		defaultFilterData: {
			'user.name': '',
			'enrolments.voice_part_id': [],
			'enrolments.ensemble_id': [],
			'roles.id': [],
		},
		searchableFilterNames: ['user.name'],
		setData: (nameOrData, value) =>
			setSingerFilterData(previousData =>
				typeof nameOrData === 'object' && nameOrData !== null
					? { ...previousData, ...nameOrData }
					: { ...previousData, [nameOrData]: value }
			),
		submit: () => {},
	};
	const visibleHoldingAreaSingers = filterHoldingAreaSingers(holdingAreaSingers, singerFilterData);

	function removeSingerFromHoldingArea(singerRemoving) {
		setHoldingAreaSingers(previousSingers => previousSingers.filter(singer => singer.id !== singerRemoving.id));
	}

	function removeSingerFromStack(singer) {
		setData(
			'singer_positions',
			data.singer_positions.filter(stackSinger => stackSinger.id !== singer.id)
		);
	}

	function moveSingerToHoldingArea(singer) {
		if (!singer) {
			return;
		}

		removeSingerFromStack(singer);

		setHoldingAreaSingers(previousSingers =>
			previousSingers.some(holdingSinger => holdingSinger.id === singer.id)
				? previousSingers
				: [...previousSingers, singer]
		);
		setSelectedSinger(null);
	}

	function handleDragStart({ active }) {
		setActiveDrag(active.data.current);
		setSelectedSinger(null);
	}

	function handleDragEnd({ active, over }) {
		setActiveDrag(null);

		const action = resolveRiserStackDropAction(active.data.current, over?.data.current);

		if (!action) {
			setSelectedSinger(null);
			return;
		}

		if (action.type === 'place-on-spot') {
			if (action.source === 'holding') {
				removeSingerFromHoldingArea(action.singer);
			}

			setData('singer_positions', placeSingerAtRiserSpot(data.singer_positions, action.singer, action.position));
		} else if (action.type === 'return-to-holding-area') {
			moveSingerToHoldingArea(action.singer);
		}

		setSelectedSinger(null);
	}

	return (
		<>
			<div className="px-8">
				<div className="mt-4 grid grid-cols-1 gap-x-4 gap-y-4 sm:mt-6 sm:grid-cols-3 sm:gap-y-6 lg:grid-cols-6">
					<div className="sm:col-span-1">
						<Label label="Rows" forInput="rows" />
						<TextInput
							name="rows"
							type="number"
							min={1}
							value={data.rows}
							updateFn={value => setData('rows', value)}
							hasErrors={!!errors.rows}
						/>
						{errors.rows && <Error>{errors.rows}</Error>}
					</div>

					<div className="sm:col-span-1">
						<Label label="Columns" forInput="columns" />
						<TextInput
							name="columns"
							type="number"
							min={1}
							value={data.columns}
							updateFn={value => setData('columns', value)}
							hasErrors={!!errors.columns}
						/>
						{errors.columns && <Error>{errors.columns}</Error>}
					</div>

					<div className="sm:col-span-1">
						<Label label="Front Row Singers" forInput="front_row_length" />
						<TextInput
							name="front_row_length"
							type="number"
							min={1}
							value={data.front_row_length}
							updateFn={value => setData('front_row_length', value)}
							hasErrors={!!errors.front_row_length}
						/>
						{errors.front_row_length && <Error>{errors.front_row_length}</Error>}
					</div>

					<div className="sm:col-span-1">
						<DetailToggle
							label="Front row on floor?"
							description="Show a 'floor' row in front of the riser stack."
							value={data.front_row_on_floor}
							updateFn={value => setData('front_row_on_floor', value)}
						/>
					</div>

					<div className="sm:col-span-1">
						<DetailToggle
							label="Show heights"
							description="Show singers' heights instead of initials."
							value={showHeights}
							updateFn={value => setShowHeights(value)}
						/>
					</div>
				</div>
			</div>

			<DndContext
				sensors={sensors}
				collisionDetection={getDragCollision}
				onDragStart={handleDragStart}
				onDragEnd={handleDragEnd}
				onDragCancel={() => setActiveDrag(null)}
			>
				<div className="flex flex-wrap border-t">
					<div className="w-full border-r border-gray-200 md:w-1/3 xl:w-2/7">
						<IndexContainer
							forceMobileFilters
							showFilters={showSingerFilters}
							tableControls={
								<div
									onKeyDown={event => {
										if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
											event.preventDefault();
										}
									}}
								>
									<TableControls
										filters={singerFilters}
										sorts={singerSorts}
										form={singerFilterForm}
										filterLabel="singers"
										forceMobileLayout
										onToggleFilters={() => setShowSingerFilters(previousValue => !previousValue)}
									/>
								</div>
							}
							filterPane={
								<FilterDrawer closeFn={() => setShowSingerFilters(false)}>
									<Filters
										routeName="stacks.index"
										filters={singerFilters}
										form={singerFilterForm}
										forceMobile
									/>
								</FilterDrawer>
							}
							tableMobile={
								<RiserStackHoldingArea
									voiceParts={voiceParts}
									singers={visibleHoldingAreaSingers}
									allSingers={holdingAreaSingers}
									sort={singerFilterData.sort}
									sortDir={singerFilterData.sortDir}
									setSelectedSinger={setSelectedSinger}
									selectedSinger={selectedSinger}
									moveSelectedSingerToHoldingArea={() => moveSingerToHoldingArea(selectedSinger)}
									showImperial={showImperial}
									dragEnabled={isDesktop}
								/>
							}
							tableDesktop={
								<RiserStackHoldingArea
									voiceParts={voiceParts}
									singers={visibleHoldingAreaSingers}
									allSingers={holdingAreaSingers}
									sort={singerFilterData.sort}
									sortDir={singerFilterData.sortDir}
									setSelectedSinger={setSelectedSinger}
									selectedSinger={selectedSinger}
									moveSelectedSingerToHoldingArea={() => moveSingerToHoldingArea(selectedSinger)}
									showImperial={showImperial}
									dragEnabled={isDesktop}
									isDragTarget={activeDrag?.source === 'spot'}
								/>
							}
						/>
					</div>

					<div className="w-full overflow-scroll md:w-2/3 xl:w-5/7">
						<RiserStackEditor
							editing
							rows={parseInt(data.rows)}
							columns={parseInt(data.columns)}
							frontRowOnFloor={data.front_row_on_floor}
							spotsOnFrontRow={parseInt(data.front_row_length)}
							singerPositions={data.singer_positions}
							setPositions={value => setData('singer_positions', value)}
							setSelectedSinger={setSelectedSinger}
							selectedSinger={selectedSinger}
							removeSingerFromHoldingArea={removeSingerFromHoldingArea}
							showHeights={showHeights}
							showImperial={showImperial}
							currentUserId={user.id}
							voiceParts={voiceParts}
							dragEnabled={isDesktop}
							isDraggingSinger={Boolean(activeDrag)}
						/>
					</div>
				</div>
				<DragOverlay
					modifiers={[centerDragPreviewOverCursor]}
					dropAnimation={null}
					style={{ width: 72, height: 72 }}
				>
					{activeDrag?.singer && (
						<RiserStackSingerDragPreview
							singer={activeDrag.singer}
							showHeights={showHeights}
							showImperial={showImperial}
							currentUserId={user.id}
							voiceParts={voiceParts}
						/>
					)}
				</DragOverlay>
			</DndContext>
		</>
	);
};

export default RiserStackFormLayout;
