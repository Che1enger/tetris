import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import "./Leaderboard.css";
import axios from 'axios';
import { API_URL } from '../config';

const Leaderboard = () => {
    const [activeTab, setActiveTab] = useState("single");
    const [singlePlayerLeaderboard, setSinglePlayerLeaderboard] = useState([]);
    const [networkLeaderboard, setNetworkLeaderboard] = useState([]);
    const { t } = useTranslation();

    useEffect(() => {
        fetchLeaderboardData();
    }, []);

    const fetchLeaderboardData = async () => {
        try {
            const [singleResponse, networkResponse] = await Promise.all([
                axios.get(`${API_URL}/api/leaderboard/single`),
                axios.get(`${API_URL}/api/leaderboard/network`)
            ]);

            console.log("Single Leaderboard Raw Response:", singleResponse.data);
            setSinglePlayerLeaderboard(singleResponse.data.data || []);

            console.log("Network Leaderboard Raw Response:", networkResponse.data);
            setNetworkLeaderboard(networkResponse.data.data || []);
        } catch (error) {
            console.error("Error fetching leaderboard data:", error);
        }
    };

    return (
        <div className="leaderboard-container">
            <div className="leaderboard-tabs">
                <button
                    className={`tab-button ${activeTab === "single" ? "active" : ""}`}
                    onClick={() => setActiveTab("single")}
                >
                    {t("leaderboard.singlePlayer")}
                </button>
                <button
                    className={`tab-button ${activeTab === "network" ? "active" : ""}`}
                    onClick={() => setActiveTab("network")}
                >
                    {t("leaderboard.networkGame")}
                </button>
            </div>

            <div className="leaderboard-content">
                {activeTab === "single" ? (
                    <div className="leaderboard-list">
                        <h3>
                            {t("leaderboard.title")} ({t("leaderboard.singlePlayer")})
                        </h3>
                        <div className="leaderboard-header">
                            <span>{t("leaderboard.player")}</span>
                            <span>{t("leaderboard.bestScore")}</span>
                        </div>
                        {singlePlayerLeaderboard.map((player, index) => (
                            <div key={index} className="leaderboard-item">
                                <span className="player-name">{player.username}</span>
                                <span className="player-score">{player.maxScore}</span>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="leaderboard-list">
                        <h3>
                            {t("leaderboard.title")} ({t("leaderboard.networkGame")})
                        </h3>
                        <div className="leaderboard-header">
                            <span>{t("leaderboard.player")}</span>
                            <span>{t("leaderboard.wins")}</span>
                        </div>
                        {networkLeaderboard.map((player, index) => (
                            <div key={index} className="leaderboard-item">
                                <span className="player-name">{player.username}</span>
                                <span className="player-score">{player.wins}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default Leaderboard;