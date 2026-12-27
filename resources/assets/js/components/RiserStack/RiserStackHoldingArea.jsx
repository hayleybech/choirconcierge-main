import React from 'react';
import { useDroppable } from '@dnd-kit/core';
import classNames from "../../classNames";
import RiserStackHoldingAreaSinger from "./RiserStackHoldingAreaSinger";
 
const RiserStackHoldingArea = ({
	voiceParts,
	singers,
	allSingers = singers,
	sort = 'full-name',
	sortDir = 'asc',
	setSelectedSinger,
	selectedSinger,
	moveSelectedSingerToHoldingArea,
	showImperial,
	dragEnabled = false,
	isDragTarget = false,
}) => {
	const sortedSingers = sortSingers(singers, sort, sortDir);
	const {setNodeRef, isOver} = useDroppable({
		id: 'riser-holding-area',
		data: {type: 'holding-area'},
		disabled: !dragEnabled,
	});
	const shouldHighlightHoldingArea = (selectedSinger && !holdingAreaContainsSelectedSinger()) || isDragTarget || isOver;

	function getSingerVoiceParts(singer) {
		return voiceParts.filter(voicePart =>
			singer.enrolments.some(enrolment => enrolment.voice_part_id === voicePart.id)
		);
	}

	function holdingAreaContainsSelectedSinger() {
		if(! selectedSinger){
			return false;
		}
		return allSingers.some(singer => singer.id === selectedSinger.id);
	}

	function toggleSelectedSinger(singer) {
		setSelectedSinger(singer !== selectedSinger ? singer : null);
	}

	return (
		<div
			ref={setNodeRef}
			className={classNames(
				'h-full overflow-y-auto relative',
				shouldHighlightHoldingArea && 'ring-2 ring-purple-500'
			)}
			aria-label="Holding Area"
		>
			<ul role="list" className="relative z-0 divide-y divide-gray-200">
				{sortedSingers.map(singer => (
					<RiserStackHoldingAreaSinger
						key={singer.id}
						singer={singer}
						voiceParts={getSingerVoiceParts(singer)}
						isSelected={selectedSinger?.id === singer.id}
						onSelect={() => toggleSelectedSinger(singer)}
						showImperial={showImperial}
						dragEnabled={dragEnabled}
					/>
			))}
			</ul>
			{selectedSinger && !holdingAreaContainsSelectedSinger() &&
				<button
					type="button"
					aria-label={`Return ${selectedSinger.user.name} to holding area`}
					onClick={moveSelectedSingerToHoldingArea}
					className="focus:outline-none"
				>
					{/* Extend touch target to entire panel */}
					<span className="absolute inset-0 z-20 bg-purple-400 opacity-50" aria-hidden="true"/>
				</button>
			}
			{(isDragTarget || isOver) && !selectedSinger && (
				<div className="pointer-events-none absolute inset-0 z-20 bg-purple-400 opacity-50" aria-hidden="true" />
			)}
		</div>
	);
}

function sortSingers(singers, sort, sortDir) {
	return [...singers].sort((firstSinger, secondSinger) =>
		sort === 'height'
			? compareSingerHeights(firstSinger, secondSinger, sortDir)
			: compareSingerNames(firstSinger, secondSinger, sort, sortDir)
	);
}

function compareSingerHeights(firstSinger, secondSinger, sortDir) {
	const firstHeight = getSingerHeight(firstSinger);
	const secondHeight = getSingerHeight(secondSinger);

	if (firstHeight === null || secondHeight === null) {
		return firstHeight === secondHeight ? 0 : firstHeight === null ? 1 : -1;
	}

	return sortDir === 'desc' ? secondHeight - firstHeight : firstHeight - secondHeight;
}

function compareSingerNames(firstSinger, secondSinger, sort, sortDir) {
	const [primaryName, secondaryName] =
		sort === 'last-name-first' ? ['last_name', 'first_name'] : ['first_name', 'last_name'];
	const comparison =
		(firstSinger.user[primaryName] ?? '').localeCompare(secondSinger.user[primaryName] ?? '') ||
		(firstSinger.user[secondaryName] ?? '').localeCompare(secondSinger.user[secondaryName] ?? '');

	return sortDir === 'desc' ? -comparison : comparison;
}

function getSingerHeight(singer) {
	const height = singer.user.height;

	return height === null || height === undefined || height === '' || !Number.isFinite(Number(height))
		? null
		: Number(height);
}

export default RiserStackHoldingArea;