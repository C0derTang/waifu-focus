import { useState, useEffect, useMemo } from "react";
import { safeStorage } from "../utils/chromePolyfill";
import { buildGroupList } from "../utils/groups";
import { resizeImage } from "../utils/images";

const allIndexes = (n) => Array.from({ length: n }, (_, i) => i);

function storageError() {
  return typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError;
}

// Small form used for both "new group" and "new member": a name plus a photo
function NameImageForm({ namePlaceholder, submitLabel, imageLabel, requireImage, onSubmit, onCancel }) {
  const [name, setName] = useState("");
  const [image, setImage] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleFile = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      setImage(await resizeImage(file));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!name.trim()) return setError("Please enter a name");
    if (requireImage && !image) return setError("Please choose a photo");
    onSubmit({ name: name.trim(), image });
    setName("");
    setImage(null);
    setError("");
    event.target.reset();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2 p-3 rounded-xl bg-white/70 border border-pink-100">
      <div className="flex items-center gap-3">
        {image ? (
          <img src={image} alt="preview" className="w-12 h-12 rounded-full object-cover border-2 border-pink-200" />
        ) : (
          <div className="w-12 h-12 rounded-full bg-slate-100 border-2 border-dashed border-slate-300" />
        )}
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={namePlaceholder}
          maxLength={40}
          className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-pink-300"
        />
      </div>
      <label className="text-xs text-slate-500">
        {imageLabel}
        <input
          type="file"
          accept="image/*"
          onChange={handleFile}
          className="block w-full mt-1 text-xs text-slate-600 file:mr-2 file:px-3 file:py-1 file:rounded-full file:border-0 file:bg-pink-100 file:text-pink-600"
        />
      </label>
      {error && <p className="text-xs text-red-500">{error}</p>}
      <div className="flex justify-end gap-2">
        {onCancel && (
          <button type="button" onClick={onCancel} className="px-3 py-1 text-sm rounded-full text-slate-500 hover:bg-slate-100">
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={busy}
          className="px-4 py-1 text-sm font-semibold rounded-full text-white bg-[var(--text-color)] hover:opacity-90 disabled:opacity-50"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

function GroupIcon({ group, selected }) {
  const base = `w-24 h-24 rounded-full border-2 border-gray-300 m-2 transition-transform duration-300 ease-in-out shadow-md ${selected ? "selected-waifu-img" : ""}`;
  if (group.icon) {
    return <img src={group.icon} alt={group.name} title={group.name} className={`${base} object-cover`} />;
  }
  return (
    <div title={group.name} className={`${base} flex items-center justify-center bg-white text-lg font-bold text-pink-500 text-center px-2 break-words`}>
      {group.name.slice(0, 10)}
    </div>
  );
}

function KpopTab() {
  const [customGroups, setCustomGroups] = useState([]);
  const [activeGroupId, setActiveGroupId] = useState(null);
  const [memberSelections, setMemberSelections] = useState({});
  const [showNewGroup, setShowNewGroup] = useState(false);

  useEffect(() => {
    safeStorage.get(["idolpic", "memberSelections", "customGroups"], function (result) {
      setCustomGroups(result.customGroups || []);
      setMemberSelections(result.memberSelections || {});
      if (result.idolpic !== undefined && result.idolpic !== null) {
        setActiveGroupId(result.idolpic);
      }
    });
  }, []);

  const groups = useMemo(() => buildGroupList(customGroups), [customGroups]);
  const activeGroup = groups.find((g) => g.id === activeGroupId) || null;
  const selectedMembers = activeGroup
    ? memberSelections[activeGroup.id] ?? allIndexes(activeGroup.members.length)
    : [];

  // Save which group is active and which of its members appear on the blocked page
  const saveSelection = (groupId, selection, baseSelections = memberSelections) => {
    const updated = { ...baseSelections, [groupId]: selection };
    setMemberSelections(updated);
    safeStorage.set({ idolpic: groupId, selectedMembers: selection, memberSelections: updated });
  };

  const saveCustomGroups = (next) => {
    setCustomGroups(next);
    safeStorage.set({ customGroups: next }, function () {
      const err = storageError();
      if (err) alert(`Couldn't save: ${err.message}. Try removing some photos.`);
    });
  };

  const handleGroupClick = (group) => {
    setActiveGroupId(group.id);
    saveSelection(group.id, memberSelections[group.id] ?? allIndexes(group.members.length));
  };

  const handleMemberToggle = (index) => {
    const next = selectedMembers.includes(index)
      ? selectedMembers.filter((i) => i !== index)
      : [...selectedMembers, index];
    saveSelection(activeGroup.id, next);
  };

  const createGroup = ({ name, image }) => {
    const id = `custom-${Date.now()}`;
    saveCustomGroups([...customGroups, { id, name, icon: image, members: [] }]);
    setShowNewGroup(false);
    setActiveGroupId(id);
    saveSelection(id, []);
  };

  const updateActiveCustomGroup = (update) =>
    customGroups.map((g) => (g.id === activeGroup.id ? { ...g, ...update(g) } : g));

  const addMember = ({ name, image }) => {
    const newIndex = activeGroup.members.length;
    saveCustomGroups(updateActiveCustomGroup((g) => ({ members: [...g.members, { name, image }] })));
    saveSelection(activeGroup.id, [...selectedMembers, newIndex]); // new members start selected
  };

  const removeMember = (index) => {
    saveCustomGroups(updateActiveCustomGroup((g) => ({ members: g.members.filter((_, i) => i !== index) })));
    // Selections are stored by position, so shift everything after the removed member down
    const shifted = selectedMembers.filter((i) => i !== index).map((i) => (i > index ? i - 1 : i));
    saveSelection(activeGroup.id, shifted);
  };

  const deleteGroup = () => {
    if (!confirm(`Delete ${activeGroup.name} and all its photos?`)) return;
    saveCustomGroups(customGroups.filter((g) => g.id !== activeGroup.id));
    const rest = { ...memberSelections };
    delete rest[activeGroup.id];
    setMemberSelections(rest);
    setActiveGroupId(null);
    safeStorage.set({ idolpic: null, selectedMembers: [], memberSelections: rest });
  };

  return (
    <div className="flex flex-col items-center">
      <ul className="flex flex-wrap justify-center">
        {groups.map((group) => (
          <li
            key={group.id}
            onClick={() => handleGroupClick(group)}
            className={`cursor-pointer m-2 p-1 ${activeGroup && activeGroup.id === group.id ? "selected-group" : ""}`}
          >
            <GroupIcon group={group} selected={activeGroup && activeGroup.id === group.id} />
          </li>
        ))}
        <li className="m-2 p-1">
          <button
            onClick={() => setShowNewGroup((v) => !v)}
            title="Add your own group"
            className="w-24 h-24 m-2 rounded-full border-2 border-dashed border-pink-300 bg-white/60 text-pink-500 flex flex-col items-center justify-center hover:bg-pink-50 transition-colors"
          >
            <span className="text-3xl leading-none">+</span>
            <span className="text-xs font-semibold">Add group</span>
          </button>
        </li>
      </ul>

      {showNewGroup && (
        <div className="w-full max-w-lg mt-2">
          <NameImageForm
            namePlaceholder="Group name"
            imageLabel="Group photo (optional)"
            submitLabel="Create group"
            onSubmit={createGroup}
            onCancel={() => setShowNewGroup(false)}
          />
        </div>
      )}

      {activeGroup && (
        <div className="mt-8 w-full max-w-lg">
          <div className="glass-panel p-6 rounded-2xl soft-shadow border border-pink-100 bg-white/60">
            <h3 className="text-xl font-bold mb-4 text-center">
              {activeGroup.name} Members
            </h3>

            {activeGroup.members.length === 0 && (
              <p className="text-sm text-center text-slate-500 mb-4">No members yet. Add one below!</p>
            )}

            <div className="flex flex-wrap gap-2 justify-center">
              {activeGroup.members.map((member, index) => {
                const isSelected = selectedMembers.includes(index);
                return (
                  <div key={`${member.name}-${index}`} className="relative group/member">
                    <button
                      onClick={() => handleMemberToggle(index)}
                      className={`
                        group relative pl-1 pr-4 py-1 rounded-full text-sm font-semibold transition-all duration-300 ease-out
                        flex items-center gap-2 border
                        ${isSelected
                          ? "bg-[var(--text-color)] text-white border-transparent shadow-lg scale-105"
                          : "bg-white text-slate-600 border-slate-200 hover:border-pink-200 hover:bg-pink-50/50"
                        }
                      `}
                    >
                      <img src={member.image} alt="" className="w-7 h-7 rounded-full object-cover" />
                      {member.name}
                    </button>
                    {activeGroup.custom && (
                      <button
                        onClick={() => removeMember(index)}
                        title={`Remove ${member.name}`}
                        className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white text-xs leading-none opacity-0 group-hover/member:opacity-100 transition-opacity"
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-4 text-center">
              <span className="text-xs text-slate-400 font-medium px-3 py-1 bg-slate-50 rounded-full">
                {selectedMembers.length} selected
              </span>
            </div>

            {activeGroup.custom && (
              <div className="mt-6 flex flex-col gap-3">
                <NameImageForm
                  namePlaceholder="Member name"
                  imageLabel="Member photo"
                  submitLabel="Add member"
                  requireImage
                  onSubmit={addMember}
                />
                <button onClick={deleteGroup} className="self-center text-xs text-red-500 hover:underline">
                  Delete this group
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default KpopTab;
