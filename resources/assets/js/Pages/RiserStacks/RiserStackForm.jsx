import React, {useState} from 'react';
import { useForm, usePage } from "@inertiajs/react";
import {
	closestCenter,
	DndContext,
	DragOverlay,
	KeyboardSensor,
	PointerSensor,
	pointerWithin,
	useSensor,
	useSensors,
} from '@dnd-kit/core';
import { useMediaQuery } from 'react-responsive';
import FormSection from "../../components/FormSection";
import Label from "../../components/inputs/Label";
import TextInput from "../../components/inputs/TextInput";
import Error from "../../components/inputs/Error";
import Help from "../../components/inputs/Help";
import ButtonLink from "../../components/inputs/ButtonLinkV2";
import Button from "../../components/inputs/ButtonV2";
import RiserStackEditor from "../../components/RiserStack/RiserStackEditor";
import DetailToggle from "../../components/inputs/DetailToggle";
import RiserStackHoldingArea from "../../components/RiserStack/RiserStackHoldingArea";
import RiserStackSingerDragPreview from "../../components/RiserStack/RiserStackSingerDragPreview";
import { placeSingerAtRiserSpot, resolveRiserStackDropAction } from './riserStackDragDrop';
import FormFooter from "../../components/FormFooter";
import Form from "../../components/Form";
import useRoute from "../../hooks/useRoute";
import useMetricImperialPreference from "../../hooks/useMetricImperialPreference";
import CheckboxGroup from "../../components/inputs/CheckboxGroup";
import IndexContainer from "../../components/IndexContainer";
import Filters from "../../components/Filters/Filters";
import FilterDrawer from "../../components/Filters/FilterDrawer";
import TableControls from "../../components/Table/TableControls";
import {
    createSingerEnsembleFilters,
    createSingerRoleFilter,
    createSingerVoicePartFilter,
} from "../../components/SingerFilterDescriptors";

const RiserStackForm = ({ stack, voiceParts, singers, ensembles, roles = [] }) => {
    const { route } = useRoute();
    const isDesktop = useMediaQuery({ query: '(min-width: 1024px)' });
    const pointerSensor = useSensor(PointerSensor, {activationConstraint: {distance: 8}});
    const keyboardSensor = useSensor(KeyboardSensor);
    const sensors = useSensors(...(isDesktop ? [pointerSensor, keyboardSensor] : []));
    const [activeTab, setActiveTab] = useState('details');
    const tabs = [
        ['details', 'Details'],
        ['layout', 'Layout'],
    ];

    const { user } = usePage().props;

    const [showHeights, setShowHeights] = useState(false);
    const [showSingerFilters, setShowSingerFilters] = useState(false);
    const showImperial = useMetricImperialPreference();

    const { data, setData, post, put, processing, errors } = useForm({
        title: stack?.title ?? '',
        rows: stack?.rows ?? 4,
        columns: stack?.columns ?? 4,
        front_row_length: stack?.front_row_length ?? 1,
        front_row_on_floor: stack?.front_row_on_floor ?? false,
        singer_positions: stack?.members ??  [],
        ensembles: stack?.ensembles?.map(e => e.id) ?? [],
    });

    function submit(e) {
        e.preventDefault();
        const options = {
            onError: validationErrors => setActiveTab(
                Object.keys(validationErrors).some(field => field === 'title' || field.startsWith('ensembles'))
                    ? 'details'
                    : 'layout'
            ),
        };

        stack ? put(route('stacks.update', {stack}), options) : post(route('stacks.store'), options);
    }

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
        sort: 'full-name',
        sortDir: 'asc',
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

    function removeSingerFromHoldingArea(singerRemoving){
        setHoldingAreaSingers(previousSingers => previousSingers.filter(singer => singer.id !== singerRemoving.id));
    }

    function moveSingerToHoldingArea(singer){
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

    function removeSingerFromStack(singer){
        setData('singer_positions', data.singer_positions.filter(stackSinger => stackSinger.id !== singer.id));
    }

    function handleDragEnd({active, over}) {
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
		<Form onSubmit={submit}>
			<nav
				className="mb-6 flex w-full border-b border-gray-200"
				aria-label="Riser stack form sections"
				role="tablist"
			>
				{tabs.map(([tab, label]) => (
					<button
						key={tab}
						type="button"
						role="tab"
						id={`riser-stack-form-tab-${tab}`}
						aria-controls={`riser-stack-form-panel-${tab}`}
						className={`flex-1 cursor-pointer border-b-2 px-3 py-3 text-sm font-medium ${
							activeTab === tab
								? 'border-purple-600 text-purple-600'
								: 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'
						}`}
						aria-selected={activeTab === tab}
						onClick={() => setActiveTab(tab)}
					>
						{label}
					</button>
				))}
			</nav>

			<div
				role="tabpanel"
				id="riser-stack-form-panel-details"
				aria-labelledby="riser-stack-form-tab-details"
				hidden={activeTab !== 'details'}
				className={activeTab === 'details' ? 'space-y-8' : 'hidden'}
			>
				<div className="px-8 max-w-5xl mx-auto">
					<FormSection>
						<div className="sm:col-span-6">
							<Label label="Riser Stack Title" forInput="title" />
							<TextInput
								name="title"
								value={data.title}
								updateFn={value => setData('title', value)}
								hasErrors={!!errors['title']}
							/>
							{errors.title && <Error>{errors.title}</Error>}
						</div>

						{ensembles.length > 1 && (
							<div className="sm:col-span-6">
								<fieldset className="rounded border border-purple-700 bg-purple-100 p-4">
									<legend className="contents text-base font-medium text-purple-600">
										Ensembles
									</legend>
									<Help>
										<div className="text-purple-700">
											Optional: If selected, only active members in these ensembles who also match
											the targeting criteria can view this song. With no ensembles selected, there
											is no ensemble restriction.
										</div>
									</Help>
									<CheckboxGroup
										name="ensembles"
										options={ensembles.map(ensemble => ({ id: ensemble.id, name: ensemble.name }))}
										value={data.ensembles}
										updateFn={value => setData('ensembles', value)}
									/>
									{(errors.ensembles || errors['ensembles.0']) && (
										<Error>{errors.ensembles || errors['ensembles.0']}</Error>
									)}
								</fieldset>
							</div>
						)}
					</FormSection>
				</div>
			</div>

			<div
				role="tabpanel"
				id="riser-stack-form-panel-layout"
				aria-labelledby="riser-stack-form-tab-layout"
				hidden={activeTab !== 'layout'}
				className={activeTab === 'layout' ? 'space-y-8' : 'hidden'}
			>
				<div className="px-8">
					<div
						className="mt-4 grid grid-cols-1 gap-y-4 gap-x-4 sm:mt-6 sm:gap-y-6 sm:grid-cols-3 lg:grid-cols-6"
					>
						<div className="sm:col-span-1">
							<Label label="Rows" forInput="rows" />
							<TextInput
								name="rows"
								type="number"
								min={1}
								value={data.rows}
								updateFn={value => setData('rows', value)}
								hasErrors={!!errors['rows']}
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
								hasErrors={!!errors['columns']}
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
								hasErrors={!!errors['front_row_length']}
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
					onDragStart={({active}) => {
						setActiveDrag(active.data.current);
						setSelectedSinger(null);
					}}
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
										<Filters routeName="stacks.index" filters={singerFilters} form={singerFilterForm} forceMobile />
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
										moveSelectedSingerToHoldingArea={() => {
											moveSingerToHoldingArea(selectedSinger);
										}}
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
										moveSelectedSingerToHoldingArea={() => {
											moveSingerToHoldingArea(selectedSinger);
										}}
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
								width={1000}
								height={500}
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
						style={{width: 72, height: 72}}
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
			</div>

			<div className="px-3 pb-3">
				<FormFooter>
					<ButtonLink href={stack ? route('stacks.show', { stack }) : route('stacks.index')}>
						Cancel
					</ButtonLink>
					<Button intent="primary" weight="solid" type="submit" className="ml-3" disabled={processing}>
						Save
					</Button>
				</FormFooter>
			</div>
		</Form>
	);
}

export default RiserStackForm;

function filterHoldingAreaSingers(singers, filterData) {
    const searchTerm = (filterData['user.name'] ?? '').trim().toLowerCase();
    const voicePartIds = filterData['enrolments.voice_part_id'] ?? [];
    const ensembleIds = filterData['enrolments.ensemble_id'] ?? [];
    const roleIds = filterData['roles.id'] ?? [];

    return singers.filter(singer =>
        (singer.user.name ?? '').toLowerCase().includes(searchTerm) &&
        (voicePartIds.length === 0 ||
            (singer.enrolments ?? []).some(enrolment =>
                voicePartIds.some(voicePartId => String(enrolment.voice_part_id) === String(voicePartId))
            )) &&
        (ensembleIds.length === 0 ||
            (singer.enrolments ?? []).some(enrolment =>
                ensembleIds.some(ensembleId => String(enrolment.ensemble_id) === String(ensembleId))
            )) &&
        (roleIds.length === 0 ||
            (singer.roles ?? []).some(role => roleIds.some(roleId => String(role.id) === String(roleId)))
        )
    );
}

/** @param {Parameters<import('@dnd-kit/core').CollisionDetection>[0]} args */
export function getDragCollision(args) {
	const droppableRects = new Map(args.droppableRects);

	args.droppableContainers.forEach(({id, node}) => {
		const currentRect = node.current?.getBoundingClientRect();

		if (currentRect) {
			droppableRects.set(id, currentRect);
		} else {
			droppableRects.delete(id);
		}
	});

	const collisionArgs = {
		...args,
		droppableRects,
	};

	return args.pointerCoordinates ? pointerWithin(collisionArgs) : closestCenter(collisionArgs);
}

export function centerDragPreviewOverCursor({activatorEvent, activeNodeRect, overlayNodeRect, transform}) {
	if (!activatorEvent || !activeNodeRect || !overlayNodeRect || !('clientX' in activatorEvent)) {
		return transform;
	}

	return {
		...transform,
		x: transform.x + activatorEvent.clientX - activeNodeRect.left - overlayNodeRect.width / 2,
		y: transform.y + activatorEvent.clientY - activeNodeRect.top - overlayNodeRect.height / 2,
	};
}
