import React from 'react';
import { Tab } from '@headlessui/react';
import classNames from '../classNames';

const FormTabs = ({ tabs, activeTab, setActiveTab, children }) => (
	<Tab.Group
		selectedIndex={tabs.findIndex(tab => tab.id === activeTab)}
		onChange={index => setActiveTab(tabs[index].id)}
	>
		<Tab.List className="mb-6 flex w-full border-b border-gray-200">
			{tabs.map(({ id, label }) => (
				<Tab
					key={id}
					className={({ selected }) =>
						classNames(
							selected
								? 'border-purple-600 text-purple-600'
								: 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700',
							'flex-1 cursor-pointer border-b-2 px-3 py-3 text-sm font-medium focus:outline-none'
						)
					}
				>
					{label}
				</Tab>
			))}
		</Tab.List>
		<Tab.Panels>{children}</Tab.Panels>
	</Tab.Group>
);

const FormTabPanel = ({ children }) => <Tab.Panel className="space-y-8">{children}</Tab.Panel>;

export { FormTabPanel };

export default FormTabs;
