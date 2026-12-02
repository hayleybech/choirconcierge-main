import React from 'react';
import MemberLink from './MemberLink';

const ChannelSidebar = ({ category }) => {
	if (!category?.id) {
		return null;
	}

	const ensembles = category.ensembles ?? [];
	const members = category.members ?? [];

	return (
		<div className="space-y-5">
			<section aria-label="Channel overview" className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
				<h2 className="text-base font-semibold text-gray-900">Channel overview</h2>
				<p className="mt-2 text-sm font-medium text-gray-900">{category.title}</p>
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

			<section aria-label="Channel members" className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
				<h2 className="text-base font-semibold text-gray-900">Channel members</h2>
				{members.length > 0 ? (
					<ul className="mt-3 max-h-80 space-y-3 overflow-y-auto">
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
		</div>
	);
};

export default ChannelSidebar;
