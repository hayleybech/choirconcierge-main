import React, { useEffect, useState } from 'react';
import axios from 'axios';
import Badge from './Badge';
import Error from './inputs/Error';
import Icon from './Icon';
import VoicePartTag from './VoicePartTag';

const TargetingPreview = ({ className, description, previewUrl, requestData, activeMembersOnly = false }) => {
	const [previewMembers, setPreviewMembers] = useState([]);
	const [previewLoading, setPreviewLoading] = useState(true);
	const [previewError, setPreviewError] = useState(null);
	const serializedRequestData = JSON.stringify(requestData);

	useEffect(() => {
		let isCurrentRequest = true;
		setPreviewLoading(true);
		setPreviewError(null);

		axios
			.post(previewUrl, JSON.parse(serializedRequestData))
			.then(response => {
				if (isCurrentRequest) {
					setPreviewMembers(response.data);
				}
			})
			.catch(() => {
				if (isCurrentRequest) {
					setPreviewError('Unable to load the member preview.');
				}
			})
			.finally(() => {
				if (isCurrentRequest) {
					setPreviewLoading(false);
				}
			});

		return () => {
			isCurrentRequest = false;
		};
	}, [previewUrl, serializedRequestData]);

	return (
		<div className={className} aria-live="polite">
			<div>
				<h3 className="text-lg font-medium leading-6 text-gray-900">Targeting Preview</h3>
				<p className="mt-1 text-sm text-gray-500">{description}</p>
			</div>
			{previewError ? (
				<Error>{previewError}</Error>
			) : previewLoading ? (
				<div role="status" aria-label="Updating member targeting preview" className="space-y-3">
					<div
						aria-hidden="true"
						className="flex items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 p-4"
					>
						<span className="block size-10 shrink-0 animate-pulse rounded-full bg-gray-200" />
						<div>
							<p className="text-sm font-medium text-gray-700">Matching members</p>
							<div className="mt-1 flex items-center gap-2">
								<span className="block h-6 w-8 animate-pulse rounded bg-gray-200" />
								<span className="block h-3 w-28 animate-pulse rounded bg-gray-200" />
							</div>
						</div>
					</div>
					<ul
						aria-hidden="true"
						className="mt-3 max-h-[31rem] divide-y divide-gray-200 overflow-y-auto rounded-md border border-gray-200 sm:max-h-[18rem] sm:grid sm:grid-cols-2 sm:gap-1 sm:divide-y-0 sm:rounded-none sm:border-0 lg:grid-cols-1 xl:grid-cols-2"
					>
						{[0, 1, 2, 3].map(item => (
							<li
								key={item}
								className="flex min-w-0 items-center gap-2 p-2 sm:rounded-md sm:border sm:border-gray-200 sm:bg-white sm:p-2"
							>
								<span className="block size-8 shrink-0 animate-pulse rounded-full bg-gray-200" />
								<div className="min-w-0 flex-1 space-y-2">
									<span className="block h-3 w-2/3 animate-pulse rounded bg-gray-200" />
									<div className="flex gap-1">
										<span className="block h-4 w-12 animate-pulse rounded bg-gray-200" />
										<span className="block h-4 w-16 animate-pulse rounded bg-gray-200" />
									</div>
								</div>
							</li>
						))}
					</ul>
				</div>
			) : (
				<>
					<div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 p-4">
						<span
							aria-hidden="true"
							className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-gray-500"
						>
							<Icon icon="users" />
						</span>
						<div>
							<p className="text-sm font-medium text-gray-700">Matching members</p>
							<p
								role="status"
								aria-label={`${previewMembers.length}${activeMembersOnly ? ' active' : ''} ${
									previewMembers.length === 1 ? 'member matches' : 'members match'
								}`}
								className="mt-0.5 text-sm text-gray-600"
							>
								<span className="text-xl font-semibold text-gray-900 mr-2">{previewMembers.length}</span>
								<span>
									{activeMembersOnly ? ' active ' : ' '}
									{previewMembers.length === 1 ? 'member matches' : 'members match'}
								</span>
							</p>
						</div>
					</div>
					{previewMembers.length === 0 ? (
						<div className="flex flex-col items-center rounded-lg border border-dashed border-gray-300 bg-gray-50 px-6 py-8 text-center">
							<span
								aria-hidden="true"
								className="flex size-12 items-center justify-center rounded-full bg-white text-gray-400"
							>
								<Icon icon="users" />
							</span>
							<p className="mt-3 text-sm font-medium text-gray-900">No matching members yet</p>
							<p className="mt-1 text-sm text-gray-500">Try adjusting your targeting selections.</p>
						</div>
					) : (
						<ul className="mt-3 max-h-[31rem] overflow-y-auto divide-y divide-gray-200 rounded-md border border-gray-200 sm:max-h-[18rem] sm:grid sm:grid-cols-2 sm:gap-1 sm:divide-y-0 sm:rounded-none sm:border-0 lg:grid-cols-1 xl:grid-cols-2">
							{previewMembers.map(member => (
								<li
									key={member.id}
									className="flex min-w-0 items-center gap-2 p-2 sm:rounded-md sm:border sm:border-gray-200 sm:bg-white sm:p-2"
								>
									{member.avatar_url ? (
										<img
											src={member.avatar_url}
											alt={member.name}
											className="size-8 shrink-0 rounded-full object-cover"
										/>
									) : (
										<span
											aria-hidden="true"
											className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gray-200 text-sm font-medium text-gray-600"
										>
											{member.name.charAt(0).toUpperCase()}
										</span>
									)}
									<div className="min-w-0 flex-1">
										<p className="truncate text-xs font-medium text-gray-900">{member.name}</p>
										<div className="mt-1 flex flex-wrap items-center gap-1">
											{member.voice_parts?.map(voicePart => (
												<VoicePartTag
													key={voicePart.id ?? voicePart.title}
													title={voicePart.title}
													colour={voicePart.colour}
													compact
												/>
											))}
											{member.roles?.map(role => (
												<Badge key={role.id} compact>
													{role.name}
												</Badge>
											))}
										</div>
									</div>
								</li>
							))}
						</ul>
					)}
				</>
			)}
		</div>
	);
};

export default TargetingPreview;
