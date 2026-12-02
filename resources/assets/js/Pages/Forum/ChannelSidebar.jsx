import React from 'react';
import { Link } from '@inertiajs/react';
import useRoute from '../../hooks/useRoute';
import ChannelName from './ChannelName';
import MemberLink from './MemberLink';

const ChannelSidebar = ({ category, section }) => {
	const { route } = useRoute();

	if (!category?.id) {
		return null;
	}

	const ensembles = category.ensembles ?? [];
	const members = category.members ?? [];

	const overview = (
		<section aria-label="Channel overview">
			<Link
				href={route('forum.categories.topics.index', { forum_category: category.id })}
				className="text-sm font-medium text-purple-800 hover:underline"
			>
				<ChannelName name={category.title} />
			</Link>
			{category.description && <p className="mt-2 text-sm text-gray-600">{category.description}</p>}
			{category.is_choir_wide ? (
				<p className="mt-2 text-sm text-gray-600">Available to all active choir members.</p>
			) : (
				<div className="mt-2">
					<p className="text-sm text-gray-600">Available to selected ensembles:</p>
					{ensembles.length > 0 ? (
						<ul className="mt-2 list-inside list-disc space-y-1 text-sm text-gray-700">
							{ensembles.map(ensemble => (
								<li key={ensemble.id}>{ensemble.name}</li>
							))}
						</ul>
					) : (
						<p className="mt-2 text-sm text-gray-500">No active ensembles have access.</p>
					)}
				</div>
			)}
		</section>
	);
	const channelMembers = (
		<section
			aria-label="Channel members"
			className={
				section === 'members' ? 'flex min-h-0 flex-1 flex-col' : section === 'mobile' ? '-mr-4' : undefined
			}
		>
			{section === 'mobile' && <h4 className="mb-3 text-sm font-semibold text-gray-700">Members</h4>}
			{members.length > 0 ? (
				<ul
					className={`${
						section === 'members' ? 'min-h-0 flex-1' : section === 'mobile' ? 'max-h-80 pr-4' : 'max-h-80'
					} space-y-3 overflow-y-auto`}
				>
					{members.map(member => (
						<li key={member.id} className="flex min-w-0 items-center gap-2">
							{member.avatar_url ? (
								<img
									src={member.avatar_url}
									alt={member.name}
									className="h-8 w-8 shrink-0 rounded-full object-cover"
								/>
							) : (
								<span
									aria-hidden="true"
									className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-purple-100 text-sm font-semibold text-purple-800"
								>
									{member.name.charAt(0).toUpperCase()}
								</span>
							)}
							<MemberLink membershipId={member.id} className="truncate text-sm font-medium">
								{member.name}
							</MemberLink>
						</li>
					))}
				</ul>
			) : (
				<p className="mt-2 text-sm text-gray-500">No active members have access to this channel.</p>
			)}
		</section>
	);

	if (section === 'overview') {
		return overview;
	}

	if (section === 'members') {
		return channelMembers;
	}

	return (
		<div className="space-y-5">
			{overview}
			{channelMembers}
		</div>
	);
};

export default ChannelSidebar;
