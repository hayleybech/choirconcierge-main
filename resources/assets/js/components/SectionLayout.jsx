import React from 'react';
import { Tab } from '@headlessui/react';
import { useMediaQuery } from 'react-responsive';
import classNames from '../classNames';
import ScrollableTabList from './ScrollableTabList';

const SectionHeader = ({ section, mobile = false }) => {
	if (!section.title || (mobile ? !section.action : section.hideTitleOnDesktop)) {
		return null;
	}

	return (
		<div
			className={`${section.headerHorizontalPadding ??
				(mobile ? 'px-4' : 'px-8')} py-2 ${section.headerBackgroundClassName ??
				'bg-gray-100'} border-b border-gray-200 flex gap-2 justify-between`}
		>
			<h3 className="font-semibold text-gray-700">{section.title}</h3>
			{section.action}
		</div>
	);
};

const SectionLayout = ({ sections, layout }) => {
	const isGridEnabled = useMediaQuery({ query: '(min-width: 1024px)' });
	const visibleSections = sections.filter(section => section.show !== false);
	const mobileSections = visibleSections.filter(section => section.showOnMobile !== false);

	if (isGridEnabled) {
		if (layout.desktopTabLayouts) {
			return (
				<div className={layout.desktopTabContainerClassName ?? layout.className}>
					<div className={layout.desktopTabColumnClassName ?? 'flex min-h-0 flex-1 flex-col'}>
						<Tab.Group>
							<Tab.List className="flex shrink-0 overflow-x-auto border-b border-gray-200">
								{layout.desktopTabLayouts.map(tabLayout => (
									<Tab
										key={tabLayout.id}
										className={({ selected }) =>
											classNames(
												selected
													? 'border-b border-purple-500 text-purple-600'
													: 'border-b border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 hover:bg-gray-50',
												'flex-1 cursor-pointer whitespace-nowrap px-3 py-3 text-center text-sm font-medium bg-white hover:bg-gray-50'
											)
										}
									>
										{tabLayout.title}
									</Tab>
								))}
							</Tab.List>

							<Tab.Panels className="flex min-h-0 flex-1 flex-col overflow-hidden">
								{layout.desktopTabLayouts.map(tabLayout => (
									<Tab.Panel key={tabLayout.id} className="min-h-0 flex-1">
										<div className={tabLayout.className}>
											{tabLayout.columns.map(column => (
												<div key={column.id} className={column.className}>
													{column.sections
														.map(sectionId =>
															visibleSections.find(
																visibleSection => visibleSection.id === sectionId
															)
														)
														.filter(section => section)
														.map(section => (
															<div key={section.id} className={section.className}>
																<SectionHeader section={section} />
																{section.content}
															</div>
														))}
												</div>
											))}
										</div>
									</Tab.Panel>
								))}
							</Tab.Panels>
						</Tab.Group>
					</div>
					{layout.desktopTabAside && (
						<div className={layout.desktopTabAside.className}>
							{layout.desktopTabAside.sections
								.map(sectionId =>
									visibleSections.find(visibleSection => visibleSection.id === sectionId)
								)
								.filter(section => section)
								.map(section => (
									<div key={section.id} className={section.className}>
										<SectionHeader section={section} />
										{section.content}
									</div>
								))}
						</div>
					)}
				</div>
			);
		}

		return (
			<div className={layout.className}>
				{layout.columns.map((column, index) => {
					const columnId = column.id ?? index;
					const columnSections = visibleSections.filter(section => section.column === columnId);

					return (
						<div className={column.className} key={columnId}>
							{layout.desktopTabbedColumn === columnId ? (
								<Tab.Group>
									<Tab.List className="flex overflow-x-auto border-b border-gray-200">
										{columnSections.map(section => (
											<Tab
												key={section.id}
												className={({ selected }) =>
													classNames(
														selected
															? 'border-purple-500 text-purple-600 bg-gray-50'
															: 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 bg-gray-100 hover:bg-gray-50',
														'flex-1 cursor-pointer whitespace-nowrap border-b-2 px-3 py-3 text-center text-sm font-medium'
													)
												}
											>
												{section.title}
											</Tab>
										))}
									</Tab.List>

									<Tab.Panels>
										{columnSections.map(section => (
											<Tab.Panel key={section.id} className={section.className}>
												{section.content}
											</Tab.Panel>
										))}
									</Tab.Panels>
								</Tab.Group>
							) : (
								columnSections.map(section => (
									<div key={section.id} className={section.className}>
										<SectionHeader section={section} />
										{section.content}
									</div>
								))
							)}
						</div>
					);
				})}
			</div>
		);
	}

	return (
		<div>
			<Tab.Group>
				<ScrollableTabList
					as={Tab.List}
					id="section-layout-mobile-tabs"
					className="flex border-b border-gray-200"
				>
					{mobileSections.map(section => (
						<Tab
							key={section.id}
							className={({ selected }) =>
								classNames(
									selected
										? 'border-purple-500 text-purple-600 bg-gray-50'
										: 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 bg-gray-100 hover:bg-gray-50',
									'flex-1 min-w-max cursor-pointer whitespace-nowrap border-b-2 px-3 py-3 text-center text-sm font-medium'
								)
							}
						>
							{section.title}
						</Tab>
					))}
				</ScrollableTabList>

				<Tab.Panels>
					{mobileSections.map(section => (
						<Tab.Panel key={section.id}>
							<SectionHeader section={section} mobile />
							{section.mobileContent ?? section.content}
						</Tab.Panel>
					))}
				</Tab.Panels>
			</Tab.Group>
		</div>
	);
};

export default SectionLayout;
