import React, { useState, useEffect } from 'react';
import { waifus } from './constants';
import { buildGroupList } from './utils/groups';

function getRandomMemberImage(group, selectedMembers) {
  // Ignore stale indexes (e.g. a member that was since removed)
  const valid = (selectedMembers || []).filter(i => group.members[i]);
  // If no members are selected, return the group icon
  if (valid.length === 0) {
    return group.icon;
  }
  const memberIndex = valid[Math.floor(Math.random() * valid.length)];
  return group.members[memberIndex].image;
}

function BlockedPage() {
  const [activeWaifu, setActiveWaifu] = useState(null);
  const [activeKpop, setActiveKpop] = useState(null);
  const [activeTab, setActiveTab] = useState(0);
  const [selectedColor, setSelectedColor] = useState(null);
  const [customImage, setCustomImage] = useState(null);

  useEffect(() => {
    // Load the selected color and apply it
    chrome.storage.local.get(['selectedColor'], function(result) {
      if (result.selectedColor) {
        setSelectedColor(result.selectedColor);
        document.body.style.backgroundColor = result.selectedColor.bg;
        document.documentElement.style.setProperty('--glow-color', result.selectedColor.glow);
        document.documentElement.style.setProperty('--text-color', result.selectedColor.text);
      }
    });

    // Load the active tab, waifu or idol ID, and selected members from chrome storage
    chrome.storage.local.get(
      ['activeTab', 'waifupic', 'customWaifus', 'idolpic', 'selectedMembers', 'memberSelections', 'customGroups', 'custompic'],
      function(result) {
        const activeTab = result.activeTab !== undefined ? result.activeTab : 0;
        setActiveTab(activeTab);

        if (activeTab === 0 && result.waifupic !== undefined) {
          const waifuId = result.waifupic;
          const waifu = [...waifus, ...(result.customWaifus || [])].find(w => w.id === waifuId);
          setActiveWaifu(waifu);
        } else if (activeTab === 1 && result.idolpic !== undefined) {
          const idolGroup = buildGroupList(result.customGroups)
            .find(group => group.id === result.idolpic);
          if (idolGroup) {
            const randomMemberImage = getRandomMemberImage(
              idolGroup,
              result.memberSelections?.[idolGroup.id] ?? result.selectedMembers
            );
            setActiveKpop(randomMemberImage);
          }
        } else if (activeTab === 2 && result.custompic) {
          setCustomImage(result.custompic);
        }
      }
    );
  }, []);

  return (
    <div className="flex items-center justify-center min-h-screen">
      {activeTab === 0 && activeWaifu && (
        <img 
          src={activeWaifu.icon} 
          alt="Waifu" 
          className="rounded-lg shadow-lg border-2 max-h-96 transition-all duration-300"
          style={{
            borderColor: selectedColor?.text || '#4B8CD4',
            boxShadow: `0 0 15px ${selectedColor?.glow || '#57a0ff'}`
          }}
        />
      )}
      {activeTab === 1 && activeKpop && (
        <img 
          src={activeKpop} 
          alt="K-pop Idol" 
          className="rounded-lg shadow-lg border-2 max-h-96 transition-all duration-300"
          style={{
            borderColor: selectedColor?.text || '#4B8CD4',
            boxShadow: `0 0 15px ${selectedColor?.glow || '#57a0ff'}`
          }}
        />
      )}
      {activeTab === 2 && customImage && (
        <img
          src={customImage}
          alt="Custom Image"
          className="rounded-lg shadow-lg border-2 max-h-96 transition-all duration-300"
          style={{
            borderColor: selectedColor?.text || '#4B8CD4',
            boxShadow: `0 0 15px ${selectedColor?.glow || '#57a0ff'}`
          }}
        />
      )}
    </div>
  );
}

export default BlockedPage;
