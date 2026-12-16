import React from 'react';
import classNames from "../../classNames";
import {cmToInFt} from "../../Pages/Singers/components/HeightToggle";
import VoicePartTag from "../VoicePartTag";
 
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
}) => {
	const sortedSingers = sortSingers(singers, sort, sortDir);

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
			className={classNames('h-full overflow-y-auto relative', selectedSinger && !holdingAreaContainsSelectedSinger() && 'ring-2 ring-purple-500')}
			aria-label="Holding Area"
		>
			<ul role="list" className="relative z-0 divide-y divide-gray-200">
				{sortedSingers.map(singer => (
						<li key={singer.id}>
							<div className={classNames(
								'relative flex items-center justify-between space-x-3 px-6 sm:px-4 xl:px-6 py-2',
								selectedSinger?.id === singer.id ? 'bg-purple-400 ring-2 ring-inset ring-purple-500' : 'bg-white hover:bg-purple-300'
							)}>
								<div className="flex min-w-0 items-center space-x-2 xl:space-x-3">
									<div className="shrink-0">
										<img className="size-6 xl:size-8 rounded-md" src={singer.user.avatar_url} alt={singer.user.name} />
									</div>
									<div className="flex min-w-0 items-center justify-between">
										<button type="button" onClick={() => toggleSelectedSinger(singer)} className="focus:outline-none">
											{/* Extend touch target to entire panel */}
											<span className="absolute inset-0" aria-hidden="true" />
											<span className="truncate text-sm font-medium">{singer.user.name}</span>
										</button>
									</div>
								</div>
								<div className="relative z-10 flex shrink-0 items-center gap-3 pointer-events-none">
									<div className="flex items-center gap-1">
										{getSingerVoiceParts(singer).map(voicePart => (
											<VoicePartTag
												key={voicePart.id}
												title={voicePart.title}
												colour={voicePart.colour}
												compact
											/>
										))}
									</div>
									<div className="text-sm text-gray-500 sm:hidden lg:block">
										{!Number.isNaN(singer.user.height) && (
											<>
												{showImperial
													? `${cmToInFt(singer.user.height).feet} ft ${cmToInFt(singer.user.height).feet} in`
													: `${Math.round(singer.user.height)} cm`}
											</>
										)}
									</div>
								</div>
							</div>
						</li>
					))}
			</ul>
			{selectedSinger && !holdingAreaContainsSelectedSinger() &&
				<button type="button" onClick={moveSelectedSingerToHoldingArea} className="focus:outline-none">
					{/* Extend touch target to entire panel */}
					<span className="absolute inset-0 z-20 hover:bg-purple-400 opacity-50" aria-hidden="true"/>
				</button>
			}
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